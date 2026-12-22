import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as maintenance } from "@/app/api/cron/maintenance/route";
import { POST as reconcile } from "@/app/api/cron/reconcile/route";
import { MaintenanceService } from "./maintenance-service";
import { getPrisma } from "@/server/database";
import { resetServerEnvironmentForTests } from "@/server/env";
import { recordVerifiedResendEvent } from "@/server/webhooks/resend";
import { DatabaseRateLimiter } from "@/server/rate-limit";

const prisma = getPrisma();
const cronSecret = "c".repeat(40);
beforeEach(async () => {
  const url = process.env.WORDX_TEST_DATABASE_URL;
  if (process.env.WORDX_ENVIRONMENT !== "test" || !url || url !== process.env.DATABASE_URL ||
      !["127.0.0.1", "localhost"].includes(new URL(url).hostname) || !new URL(url).pathname.endsWith("_test")) {
    throw new Error("Isolated test database required");
  }
  await prisma.emailDeliveryEvent.deleteMany();
  await prisma.session.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.rateLimit.deleteMany();
  await prisma.quotaBucket.deleteMany();
  await prisma.user.deleteMany();
  vi.stubEnv("CRON_SECRET", cronSecret);
  resetServerEnvironmentForTests();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetServerEnvironmentForTests();
});
afterAll(async () => prisma.$disconnect());

function cron(path: string) {
  return new Request("http://127.0.0.1:3100/api/cron/" + path, {
    method: "POST", headers: { authorization: "Bearer " + cronSecret },
  });
}

describe("Phase 4C operational PostgreSQL boundaries", () => {
  it("preserves a bucket refreshed after retention selection", async () => {
    const now = new Date("2026-07-22T12:00:00Z");
    const stale = await prisma.rateLimit.create({ data: { key: "refreshed", count: 1, lastRequest: BigInt(0) } });
    await prisma.rateLimit.update({ where: { id: stale.id }, data: { lastRequest: BigInt(now.getTime()) } });
    // Supply a snapshot from before the refresh. PostgreSQL evaluates the real write predicate.
    vi.spyOn(prisma.rateLimit, "findMany").mockResolvedValueOnce([stale]);
    const result = await new MaintenanceService(prisma).cleanup({ dryRun: false, batchSize: 1, now });
    expect(result.eligible.rateLimits).toBe(1);
    expect(await prisma.rateLimit.count({ where: { id: stale.id } })).toBe(1);
  });

  it("reports bounded retention counts without touching records or returning keys", async () => {
    await prisma.rateLimit.createMany({ data: ["one", "two"].map(key => ({ key, count: 1, lastRequest: BigInt(0) })) });
    for (const batchSize of [1, 2]) {
      const response = await maintenance(cron("maintenance?batchSize=" + batchSize));
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(await response.json()).toEqual({
        status: "ok", dryRun: true, hasMore: batchSize === 1,
        eligible: { sessions: 0, verifications: 0, emailDeliveryEvents: 0, rateLimits: batchSize, quotaBuckets: 0 },
      });
      expect(await prisma.rateLimit.count()).toBe(2);
    }
  });

  it("paginates reconciliation without returning user IDs or accepting a raw ID as a cursor", async () => {
    const first = "cron-private-id-1";
    await prisma.user.createMany({ data: [first, "cron-private-id-2"].map(id => ({ id, name: "Synthetic", email: id + "@example.test" })) });
    await prisma.progressionLedgerEntry.create({ data: {
      userId: first, verified: true, sourceType: "CLASSIC", sourceId: "orphan", xpAmount: 1, reason: "CLASSIC_COMPLETION",
    } });
    const response = await reconcile(cron("reconcile?batchSize=1"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const page = await response.json();
    expect(page).toMatchObject({ dryRun: true, processed: 1, inconsistent: 1, hasMore: true, nextCursor: expect.any(String) });
    expect(JSON.stringify(page)).not.toContain("cron-private-id");
    expect((await reconcile(cron("reconcile?cursor=" + first))).status).toBe(400);
    const next = await reconcile(cron("reconcile?batchSize=1&cursor=" + encodeURIComponent(page.nextCursor)));
    expect(await next.json()).toMatchObject({ dryRun: true, processed: 1, inconsistent: 0, hasMore: false, nextCursor: null });
    expect(await prisma.progressionLedgerEntry.count()).toBe(1);
  });

  it("caps ledger repairs across the page and finishes outstanding sources on a repeat run", async () => {
    for (const id of ["batch-a", "batch-b"]) {
      await prisma.user.create({ data: { id, name: "Synthetic", email: id + "@example.test" } });
      await prisma.quickRushGameResult.createMany({ data: Array.from({ length: 26 }, (_, index) => ({
        userId: id, idempotencyKey: id + index, verified: true, language: "EN" as const,
        seed: "synthetic", score: 0, startedAt: new Date("2026-01-01T00:00:00Z"),
        completedAt: new Date("2026-01-01T00:01:00Z"), durationMs: 60_000,
        rulesVersion: "r1", contentVersion: "v1", completionReason: "timer_expired",
        correctCount: 0, skippedCount: 0, timedOutCount: 1, incorrectCount: 0, bestStreak: 0,
      })) });
    }
    const dry = await reconcile(cron("reconcile"));
    expect(await dry.json()).toMatchObject({ dryRun: true, inconsistent: 2, processed: 2 });
    expect(await prisma.progressionLedgerEntry.count()).toBe(0);
    const apply = () => reconcile(cron("reconcile?dryRun=false"));
    const first = await apply();
    expect(await prisma.progressionLedgerEntry.count()).toBe(50);
    expect(await first.json()).toMatchObject({ dryRun: false, deferredRepairs: 2 });
    const second = await apply();
    expect(await second.json()).toMatchObject({ deferredRepairs: 0 });
    expect(await prisma.progressionLedgerEntry.count()).toBe(52);
    expect(await (await apply()).json()).toMatchObject({ inconsistent: 0, deferredRepairs: 0 });
    expect(await prisma.progressionLedgerEntry.count()).toBe(52);
  });

  it("enforces provider event id uniqueness under concurrent delivery", async () => {
    const input = { providerEventId: "evt-duplicate", providerMessageId: "msg-1", eventType: "email.delivered", occurredAt: new Date("2026-07-01T00:00:00Z") };
    const results = await Promise.all([prisma.emailDeliveryEvent.createMany({ data: [input], skipDuplicates: true }), prisma.emailDeliveryEvent.createMany({ data: [input], skipDuplicates: true })]);
    expect(results.reduce((sum, result) => sum + result.count, 0)).toBe(1);
    expect(await prisma.emailDeliveryEvent.count()).toBe(1);
  });

  it("stores supported signed-event metadata, ignores unsupported events, and persists no recipient payload", async () => {
    const event = { type: "email.bounced", created_at: "2026-07-01T00:00:00.000Z", data: { email_id: "message-1", to: ["private@example.invalid"], subject: "private", arbitrary: { token: "secret" } } };
    expect(await recordVerifiedResendEvent("provider-event-1", event)).toEqual({ status: "accepted", recorded: true });
    expect(await recordVerifiedResendEvent("provider-event-1", event)).toEqual({ status: "accepted", recorded: false });
    expect(await recordVerifiedResendEvent("provider-event-2", { ...event, type: "email.opened" })).toEqual({ status: "ignored", recorded: false });
    const stored = await prisma.emailDeliveryEvent.findUniqueOrThrow({ where: { providerEventId: "provider-event-1" } });
    expect(stored).toMatchObject({ providerMessageId: "message-1", eventType: "email.bounced", sanitizedFailureCategory: "BOUNCE" });
    expect(JSON.stringify(stored)).not.toContain("private@example.invalid");
    expect(JSON.stringify(stored)).not.toContain("secret");
  });

  it("keeps dry-run non-mutating and deletes only records past retention in bounded batches", async () => {
    const user = await prisma.user.create({ data: { name: "Maintenance", email: "maintenance@example.invalid" } });
    const now = new Date("2026-07-22T12:00:00.000Z");
    const rateLimitCutoff = now.getTime() - 24 * 3_600_000;
    await prisma.session.createMany({ data: [
      { userId: user.id, token: "expired-token", expiresAt: new Date("2026-01-01") },
      { userId: user.id, token: "active-token", expiresAt: new Date("2027-01-01") },
    ] });
    await prisma.emailDeliveryEvent.create({ data: { providerEventId: "old-event", providerMessageId: "old-message", eventType: "email.bounced", occurredAt: new Date("2026-01-01"), receivedAt: new Date("2026-01-01") } });
    await prisma.rateLimit.createMany({ data: [
      { key: "old-rate-limit", count: 99, lastRequest: BigInt(rateLimitCutoff - 1) },
      { key: "cutoff-rate-limit", count: 2, lastRequest: BigInt(rateLimitCutoff) },
      { key: "active-rate-limit", count: 1, lastRequest: BigInt(now.getTime()) },
    ] });
    const service = new MaintenanceService(prisma);
    const dry = await service.cleanup({ dryRun: true, batchSize: 1, now });
    expect(dry.eligible).toMatchObject({ sessions: 1, emailDeliveryEvents: 1, rateLimits: 1 });
    expect(await prisma.session.count()).toBe(2);
    expect(await prisma.rateLimit.count()).toBe(3);
    await service.cleanup({ dryRun: false, batchSize: 1, now });
    expect(await prisma.session.findMany({ select: { token: true } })).toEqual([{ token: "active-token" }]);
    expect(await prisma.emailDeliveryEvent.count()).toBe(0);
    expect((await prisma.rateLimit.findMany({ orderBy: { key: "asc" }, select: { key: true } })).map(({ key }) => key)).toEqual(["active-rate-limit", "cutoff-rate-limit"]);
  });

  it("rolls back a failed operational transaction", async () => {
    await expect(prisma.$transaction(async (tx) => { await tx.emailDeliveryEvent.create({ data: { providerEventId: "rollback-event", providerMessageId: "message", eventType: "email.sent", occurredAt: new Date() } }); throw new Error("synthetic rollback"); })).rejects.toThrow("synthetic rollback");
    expect(await prisma.emailDeliveryEvent.count({ where: { providerEventId: "rollback-event" } })).toBe(0);
  });

  it("admits exactly the remaining quota across concurrent workers and window rollover", async () => {
    const key = "wordx:test:concurrent";
    let now = 10_000;
    const consume = () => new DatabaseRateLimiter(prisma, () => now).consume(key, 8, 60);
    const burst = async (remaining: number, retry: number) => {
      const decisions = await Promise.all(Array.from({ length: 16 }, consume));
      expect(decisions.filter(result => result.allowed)).toHaveLength(remaining);
      for (const decision of decisions) expect(decision.retryAfterSeconds).toBe(retry);
    };
    expect((await consume()).allowed).toBe(true);
    now += 12_345;
    await burst(7, 48);
    now = 69_999;
    expect(await consume()).toEqual({ allowed: false, retryAfterSeconds: 1 });
    now++;
    await burst(8, 60);
    expect((await new DatabaseRateLimiter(prisma, () => now).consume(key + "-other", 8, 60)).allowed).toBe(true);
  });

  it("keeps the export budget when auth storage prunes shorter windows", async () => {
    let now = 10_000;
    const limiter = new DatabaseRateLimiter(prisma, () => now);
    const consume = () => limiter.consume("wordx:account-export:synthetic", 5, 3_600);
    for (let i = 0; i < 5; i++) expect((await consume()).allowed).toBe(true);
    now += 1_800_000;
    await prisma.rateLimit.deleteMany({ where: { lastRequest: { lt: BigInt(now - 300_000) } } });
    expect(await consume()).toEqual({ allowed: false, retryAfterSeconds: 1_800 });
  });

  it("prunes only closed quota windows and re-checks a window reopened after selection", async () => {
    const now = new Date("2026-07-22T12:00:00Z");
    await prisma.quotaBucket.createMany({ data: [
      { key: "closed", count: 3, windowEndsAt: BigInt(now.getTime() - 1) },
      { key: "open", count: 3, windowEndsAt: BigInt(now.getTime() + 1) },
      { key: "reopened", count: 1, windowEndsAt: BigInt(now.getTime() + 60_000) },
    ] });
    vi.spyOn(prisma.quotaBucket, "findMany").mockResolvedValueOnce([{ key: "closed" }, { key: "reopened" }] as never);
    const result = await new MaintenanceService(prisma).cleanup({ dryRun: false, batchSize: 10, now });
    expect(result.eligible.quotaBuckets).toBe(2);
    expect((await prisma.quotaBucket.findMany({ orderBy: { key: "asc" }, select: { key: true } })).map(({ key }) => key))
      .toEqual(["open", "reopened"]);
  });

  it("shares deterministic sensitive-operation rate limits through PostgreSQL", async () => {
    let now = 1_000;
    const limiter = new DatabaseRateLimiter(prisma, () => now);
    expect((await limiter.consume("wordx:test:hashed-subject", 1, 60)).allowed).toBe(true);
    expect((await limiter.consume("wordx:test:hashed-subject", 1, 60)).allowed).toBe(false);
    now += 60_001;
    expect((await limiter.consume("wordx:test:hashed-subject", 1, 60)).allowed).toBe(true);
  });
});
