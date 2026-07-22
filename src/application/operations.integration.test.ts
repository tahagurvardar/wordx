import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { MaintenanceService } from "./maintenance-service";
import { getPrisma } from "@/server/database";
import { recordVerifiedResendEvent } from "@/server/webhooks/resend";
import { DatabaseRateLimiter } from "@/server/rate-limit";

const prisma = getPrisma();
beforeEach(async () => { await prisma.emailDeliveryEvent.deleteMany(); await prisma.session.deleteMany(); await prisma.verification.deleteMany(); await prisma.rateLimit.deleteMany(); await prisma.user.deleteMany(); });
afterAll(async () => prisma.$disconnect());

describe("Phase 4C operational PostgreSQL boundaries", () => {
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
    await prisma.session.createMany({ data: [
      { userId: user.id, token: "expired-token", expiresAt: new Date("2026-01-01") },
      { userId: user.id, token: "active-token", expiresAt: new Date("2027-01-01") },
    ] });
    await prisma.emailDeliveryEvent.create({ data: { providerEventId: "old-event", providerMessageId: "old-message", eventType: "email.bounced", occurredAt: new Date("2026-01-01"), receivedAt: new Date("2026-01-01") } });
    const service = new MaintenanceService(prisma);
    const dry = await service.cleanup({ dryRun: true, batchSize: 1, now: new Date("2026-07-22") });
    expect(dry.eligible).toMatchObject({ sessions: 1, emailDeliveryEvents: 1 });
    expect(await prisma.session.count()).toBe(2);
    await service.cleanup({ dryRun: false, batchSize: 1, now: new Date("2026-07-22") });
    expect(await prisma.session.findMany({ select: { token: true } })).toEqual([{ token: "active-token" }]);
    expect(await prisma.emailDeliveryEvent.count()).toBe(0);
  });

  it("rolls back a failed operational transaction", async () => {
    await expect(prisma.$transaction(async (tx) => { await tx.emailDeliveryEvent.create({ data: { providerEventId: "rollback-event", providerMessageId: "message", eventType: "email.sent", occurredAt: new Date() } }); throw new Error("synthetic rollback"); })).rejects.toThrow("synthetic rollback");
    expect(await prisma.emailDeliveryEvent.count({ where: { providerEventId: "rollback-event" } })).toBe(0);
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
