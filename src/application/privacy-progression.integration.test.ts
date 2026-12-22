import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrivacyService } from "@/application/privacy-service";
import { ProgressionService, ProgressionSourceError } from "@/application/progression-service";
import { SessionService } from "@/application/session-service";
import { AccountLifecycleService } from "@/application/account-lifecycle-service";
import { getPrisma } from "@/server/database";

const prisma = getPrisma();
const base = { verified: true, language: "EN" as const, seed: "trusted", score: 100, startedAt: new Date("2026-07-01T00:00:00Z"), completedAt: new Date("2026-07-01T00:01:00Z"), durationMs: 60_000, rulesVersion: "r1", contentVersion: "v1" };

async function user(email: string) { return prisma.user.create({ data: { name: "Test Player", email } }); }
async function classic(userId: string, key: string, correctCount = 10) {
  return prisma.classicGameResult.create({ data: { ...base, userId, idempotencyKey: key, correctCount, timedOutCount: 10 - correctCount, failedRiskCount: 0, incorrectCount: 0, revealCount: 0, freezeUsed: false, riskAttemptCount: 0, riskCorrectCount: 0, bestCombo: correctCount } });
}
async function quick(userId: string, key: string) {
  return prisma.quickRushGameResult.create({ data: { ...base, userId, idempotencyKey: key, completionReason: "timer_expired", correctCount: 3, skippedCount: 0, timedOutCount: 1, incorrectCount: 0, fastestCorrectMs: 500, averageCorrectMs: 700, bestStreak: 3 } });
}

beforeEach(async () => { await prisma.user.deleteMany(); await prisma.verification.deleteMany(); await prisma.rateLimit.deleteMany(); await prisma.quotaBucket.deleteMany(); });
afterAll(async () => { await prisma.$disconnect(); });

describe("privacy and private progression on PostgreSQL", () => {
  it("rejects negative XP at the database boundary", async () => {
    const one = await user("negative-xp@example.test");
    await expect(prisma.progressionLedgerEntry.create({ data: { userId: one.id, sourceType: "CLASSIC", sourceId: "invalid", xpAmount: -1, reason: "CLASSIC_COMPLETION" } })).rejects.toThrow();
    expect(await prisma.progressionLedgerEntry.count({ where: { userId: one.id } })).toBe(0);
  });

  it("exports only owned data with a stable version and no authentication secrets", async () => {
    const one = await user("export-one@example.test"); const two = await user("export-two@example.test");
    await prisma.account.create({ data: { userId: one.id, accountId: one.id, providerId: "credential", password: "secret-hash" } });
    await prisma.session.create({ data: { userId: one.id, token: "secret-session-token", expiresAt: new Date("2099-01-01") } });
    await prisma.verification.create({ data: { identifier: one.email, value: "secret-verification", expiresAt: new Date("2099-01-01") } });
    await classic(one.id, "export-classic-one"); await classic(two.id, "export-classic-two");
    const document = await new PrivacyService(prisma).exportForUser(one.id, new Date("2026-07-22T00:00:00Z"));
    const json = JSON.stringify(document);
    expect(document).toMatchObject({ schemaVersion: 1, generatedAt: "2026-07-22T00:00:00.000Z", account: { email: one.email }, statistics: { classicCompleted: 1 } });
    expect(json).not.toContain(two.email); expect(json).not.toContain("secret-hash"); expect(json).not.toContain("secret-session-token"); expect(json).not.toContain("secret-verification");
  });

  it("awards each trusted source once under concurrent retries and rejects foreign ownership", async () => {
    const one = await user("progress-one@example.test"); const two = await user("progress-two@example.test");
    const result = await classic(one.id, "progress-classic"); const service = new ProgressionService(prisma);
    await Promise.all([service.process(one.id, "CLASSIC", result.id), service.process(one.id, "CLASSIC", result.id)]);
    expect(await prisma.progressionLedgerEntry.count({ where: { userId: one.id } })).toBe(1);
    expect(await prisma.achievementUnlock.findMany({ where: { userId: one.id }, select: { key: true } })).toEqual(expect.arrayContaining([{ key: "FIRST_GAME" }, { key: "FIRST_CLASSIC_COMPLETION" }, { key: "CLASSIC_PERFECT" }]));
    await expect(service.process(two.id, "CLASSIC", result.id)).rejects.toBeInstanceOf(ProgressionSourceError);
  });

  it("reconciliation and rebuild add missing trusted entries without touching imports or orphans", async () => {
    const one = await user("rebuild@example.test"); const result = await quick(one.id, "rebuild-quick");
    await prisma.progressionLedgerEntry.create({ data: { userId: one.id, sourceType: "CLASSIC", verified: true, sourceId: "missing-source", xpAmount: 1, reason: "CLASSIC_COMPLETION" } });
    const service = new ProgressionService(prisma); const dry = await service.rebuild(one.id, false);
    expect(dry.before.missingSources).toEqual([{ sourceType: "QUICK_RUSH", sourceId: result.id }]); expect(dry.before.orphanLedgerEntryIds).toHaveLength(1);
    expect(await prisma.progressionLedgerEntry.count({ where: { userId: one.id } })).toBe(1);
    const applied = await service.rebuild(one.id, true); expect(applied.after.missingSources).toHaveLength(0); expect(applied.after.orphanLedgerEntryIds).toHaveLength(1);
    await service.rebuild(one.id, true); expect(await prisma.progressionLedgerEntry.count({ where: { userId: one.id } })).toBe(2);
  });

  it("lists only owned safe sessions and user deletion cascades all owned private data", async () => {
    const one = await user("delete@example.test"); const two = await user("session-other@example.test");
    const current = await prisma.session.create({ data: { userId: one.id, token: "token-current", userAgent: "Chrome/120 Windows", expiresAt: new Date("2099-01-01") } });
    await prisma.verification.create({ data: { identifier: one.email, value: "delete-me", expiresAt: new Date("2099-01-01") } });
    await prisma.session.create({ data: { userId: two.id, token: "token-other", expiresAt: new Date("2099-01-01") } });
    const result = await classic(one.id, "delete-classic"); await new ProgressionService(prisma).process(one.id, "CLASSIC", result.id);
    const sessions = await new SessionService(prisma).list(one.id, current.id); expect(sessions).toHaveLength(1); expect(sessions[0]).toMatchObject({ current: true, deviceSummary: "Chrome · Windows" });
    expect(JSON.stringify(sessions)).not.toContain("token-current");
    await new AccountLifecycleService(prisma).deletePermanently(one.id, one.email);
    expect(await prisma.classicGameResult.count({ where: { userId: one.id } })).toBe(0); expect(await prisma.progressionLedgerEntry.count({ where: { userId: one.id } })).toBe(0); expect(await prisma.achievementUnlock.count({ where: { userId: one.id } })).toBe(0); expect(await prisma.session.count({ where: { userId: one.id } })).toBe(0);
    expect(await prisma.session.count({ where: { userId: two.id } })).toBe(1);
    expect(await prisma.verification.count({ where: { identifier: one.email } })).toBe(0);
  });

  it("rolls account deletion back when any transactional step fails", async () => {
    const one = await user("rollback-delete@example.test"); await classic(one.id, "rollback-classic");
    await prisma.verification.create({ data: { identifier: one.email, value: "rollback-token", expiresAt: new Date("2099-01-01") } });
    const service = new AccountLifecycleService(prisma, async () => { throw new Error("synthetic transaction failure"); });
    await expect(service.deletePermanently(one.id, one.email)).rejects.toThrow("synthetic transaction failure");
    expect(await prisma.user.count({ where: { id: one.id } })).toBe(1); expect(await prisma.classicGameResult.count({ where: { userId: one.id } })).toBe(1); expect(await prisma.verification.count({ where: { identifier: one.email } })).toBe(1);
  });

  it("derives Daily streak and ten-game achievements only from official persisted attempts", async () => {
    const one = await user("streak-achievements@example.test"); const service = new ProgressionService(prisma);
    const official = [];
    for (let day = 1; day <= 7; day += 1) official.push(await prisma.dailyAttempt.create({ data: {
      userId: one.id, idempotencyKey: `official-${day}`, date: new Date(`2026-07-0${day}T00:00:00Z`), language: "EN", challengeNumber: day,
      challengeVersion: "r1:v1", rulesVersion: "r1", contentVersion: "v1", source: "SERVER_PLAY", verified: true, score: 0, correctCount: 0,
      timedOutCount: 5, incorrectCount: 0, revealCount: 0, bestCombo: 0, completedAt: new Date(`2026-07-0${day}T00:05:00Z`),
    } }));
    await prisma.dailyAttempt.create({ data: { userId: one.id, idempotencyKey: "guest-import", date: new Date("2026-07-08T00:00:00Z"), language: "EN", challengeNumber: 8, challengeVersion: "r1:v1", rulesVersion: "r1", contentVersion: "v1", source: "GUEST_IMPORT", score: 0, correctCount: 0, timedOutCount: 5, incorrectCount: 0, revealCount: 0, bestCombo: 0, completedAt: new Date("2026-07-08T00:05:00Z") } });
    for (const attempt of official) await service.process(one.id, "DAILY_CHALLENGE", attempt.id);
    for (let index = 0; index < 3; index += 1) { const result = await classic(one.id, `ten-game-${index}`, 0); await service.process(one.id, "CLASSIC", result.id); }
    const keys = new Set((await prisma.achievementUnlock.findMany({ where: { userId: one.id }, select: { key: true } })).map((item) => item.key));
    expect(keys.has("DAILY_STREAK_3")).toBe(true); expect(keys.has("DAILY_STREAK_7")).toBe(true); expect(keys.has("TEN_GAMES_COMPLETED")).toBe(true);
    expect(await prisma.progressionLedgerEntry.count({ where: { userId: one.id, sourceType: "DAILY_CHALLENGE" } })).toBe(7);
  });
});
