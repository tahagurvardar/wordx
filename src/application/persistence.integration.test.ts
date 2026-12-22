import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { DailyAttemptSource } from "@prisma/client";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { PrismaDailyProgressRepository } from "@/adapters/prisma-daily-progress-repository";
import { AccountService } from "@/application/account-service";
import { GuestImportService } from "@/application/guest-import-service";
import { ProgressionService } from "@/application/progression-service";
import { GameResultService } from "@/application/game-result-service";
import { getAuth } from "@/server/auth";
import { getPrisma } from "@/server/database";
import { selectDailyWords } from "@/domain/daily-selection";
import type { DailyCompletionRecord } from "@/domain/repositories";
import { developmentWords } from "@/content/fixtures";
import { createIdleClassicState, serializeClassicSnapshot, transitionClassic } from "@/domain/classic";
import { createIdleQuickRushState, serializeQuickRushSnapshot, transitionQuickRush } from "@/domain/quick-rush";

const prisma = getPrisma();

async function createUser(email: string) {
  return prisma.user.create({ data: { name: "Synthetic Player", email } });
}

async function completion(date = "2026-07-20"): Promise<DailyCompletionRecord> {
  const content = new ContentPackWordRepository();
  const pool = await content.listActive("en", "daily-v1");
  const selected = selectDailyWords(pool, "en", new Date(`${date}T12:00:00.000Z`));
  return {
    schemaVersion: 1, locale: "en", date, challengeNumber: selected.challengeNumber, score: 0,
    correctRounds: 0, timedOutRounds: 5, incorrectGuesses: 0, revealsUsed: 0, revealRound: null,
    bestCombo: 0, averageCorrectMilliseconds: null, completedAt: `${date}T12:05:00.000Z`,
    rulesVersion: selected.rulesVersion, contentVersion: selected.contentVersion,
    rounds: selected.wordIds.map((wordId) => ({ wordId, outcome: "timed-out", responseMilliseconds: 25_000,
      incorrectGuesses: 0, revealUsed: false, score: { base: 0, revealPenalty: 0, incorrectGuessPenalty: 0, timeBonus: 0, comboBonus: 0, riskMultiplier: 0, total: 0 } })),
  };
}

function classicSnapshot() {
  let state = transitionClassic(createIdleClassicState("en"), { type: "START", locale: "en", seed: "integration-classic", nowMs: 1_000 }, developmentWords);
  for (let index = 0; index < state.wordIds.length; index += 1) {
    const answer = developmentWords.find((word) => word.id === state.currentRound?.wordId)!.answerDisplay;
    state = transitionClassic(state, { type: "SUBMIT_GUESS", guess: answer, nowMs: 2_000 + index * 100 }, developmentWords);
    state = transitionClassic(state, { type: "ADVANCE", nowMs: 2_010 + index * 100 }, developmentWords);
    if (index < state.wordIds.length - 1) state = transitionClassic(state, { type: "BEGIN_ROUND", nowMs: 2_020 + index * 100 }, developmentWords);
  }
  return serializeClassicSnapshot(state)!;
}

function quickSnapshot() {
  let state = transitionQuickRush(createIdleQuickRushState("en"), { type: "START", locale: "en", seed: "integration-quick", nowMs: 1_000, transitionMilliseconds: 0 }, developmentWords);
  for (let index = 0; index < state.wordIds.length; index += 1) {
    const answer = developmentWords.find((word) => word.id === state.currentWord?.wordId)!.answerDisplay;
    state = transitionQuickRush(state, { type: "SUBMIT_GUESS", guess: answer, nowMs: 2_000 + index }, developmentWords);
    state = transitionQuickRush(state, { type: "TICK", nowMs: 2_000 + index }, developmentWords);
  }
  return serializeQuickRushSnapshot(state)!;
}

beforeEach(async () => {
  await prisma.user.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.rateLimit.deleteMany();
  await prisma.quotaBucket.deleteMany();
});

afterAll(async () => { await prisma.$disconnect(); });

describe("PostgreSQL identity and progress", () => {
  it("creates a password account with USER role and a non-plain-text credential", async () => {
    const password = "SecureWordX123";
    const result = await getAuth().api.signUpEmail({ body: { name: "Synthetic Player", email: "auth@example.test", password }, headers: new Headers() });
    expect(result.user.email).toBe("auth@example.test");
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "auth@example.test" } });
    const account = await prisma.account.findFirstOrThrow({ where: { userId: user.id, providerId: "credential" } });
    expect(user.role).toBe("USER");
    expect(account.password).toBeTruthy();
    expect(account.password).not.toContain(password);
  });

  it("isolates ownership and makes concurrent Daily completion idempotent", async () => {
    const [one, two, record] = await Promise.all([createUser("one@example.test"), createUser("two@example.test"), completion()]);
    const first = new PrismaDailyProgressRepository(prisma, one.id);
    const second = new PrismaDailyProgressRepository(prisma, two.id);
    const [left, right] = await Promise.all([
      first.saveWithSource(record, DailyAttemptSource.SERVER_PLAY),
      first.saveWithSource(record, DailyAttemptSource.SERVER_PLAY),
    ]);
    expect([left.created, right.created].sort()).toEqual([false, true]);
    expect((await first.read("en")).completions).toHaveLength(1);
    expect((await second.read("en")).completions).toHaveLength(0);
    expect((await second.saveWithSource(record, DailyAttemptSource.GUEST_IMPORT)).created).toBe(true);
    expect(await prisma.dailyAttempt.count()).toBe(2);
  });

  it("reports real stats/history and cascades owned records on user deletion", async () => {
    const user = await createUser("stats@example.test");
    const repository = new PrismaDailyProgressRepository(prisma, user.id);
    await repository.saveWithSource(await completion("2026-07-18"), DailyAttemptSource.GUEST_IMPORT);
    await repository.saveWithSource(await completion("2026-07-19"), DailyAttemptSource.SERVER_PLAY);
    await repository.saveWithSource(await completion("2026-07-20"), DailyAttemptSource.SERVER_PLAY);
    const service = new AccountService(prisma);
    const overview = await service.overview(user.id);
    expect(overview).toMatchObject({ totalCompleted: 2, dailyCompleted: 2, streaks: { en: { current: 2, best: 2 } } });
    const history = await service.history(user.id, { mode: "daily", locale: "en" });
    expect(history.items).toHaveLength(3);
    expect(history.items[0].completedAt > history.items[1].completedAt).toBe(true);
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.dailyAttempt.count({ where: { userId: user.id } })).toBe(0);
  });

  it("imports only eligible guest Daily records and preserves server conflicts", async () => {
    const user = await createUser("import@example.test");
    const repository = new PrismaDailyProgressRepository(prisma, user.id);
    const existing = await completion("2026-07-19");
    await repository.saveWithSource(existing, DailyAttemptSource.SERVER_PLAY);
    const valid = await completion("2026-07-20");
    const practice = await completion("2026-07-18");
    const future = await completion("2026-07-23");
    const corrupt = structuredClone(await completion("2026-07-17"));
    corrupt.rounds[0].wordId = "not-an-authoritative-word";
    const incompatible = structuredClone(await completion("2026-07-16"));
    incompatible.contentVersion = "unknown-content-version";
    const summary = await new GuestImportService(prisma, () => new Date("2026-07-22T12:00:00.000Z")).import(user.id, { records: [
      { mode: "official", record: existing }, { mode: "official", record: valid },
      { mode: "practice", record: practice }, { mode: "official", record: future }, { mode: "official", record: corrupt }, { mode: "official", record: incompatible },
    ] });
    expect(summary).toEqual({ imported: 1, alreadyExisted: 1, rejected: 4 });
    const imported = await prisma.dailyAttempt.findFirstOrThrow({ where: { userId: user.id, date: new Date("2026-07-20T00:00:00.000Z") } });
    expect(imported.source).toBe("GUEST_IMPORT");
    expect((await repository.read("en")).completions).toHaveLength(2);
    expect(await prisma.progressionLedgerEntry.count({ where: { userId: user.id, sourceType: "DAILY_CHALLENGE" } })).toBe(1);
  });

  it("preserves old snapshots as unverified history, even after retries or rebuild", async () => {
    const user = await createUser("modes@example.test");
    const other = await createUser("other-modes@example.test");
    const service = new GameResultService(prisma);
    const classicInput = { idempotencyKey: "a56543ac-8d2a-4197-bddb-32d055d71785", snapshot: classicSnapshot() };
    const quickInput = { idempotencyKey: "7a7446ea-3b76-4593-9f5f-665a03d88386", snapshot: quickSnapshot() };
    await Promise.all([service.saveClassic(user.id, classicInput), service.saveClassic(user.id, classicInput)]);
    await Promise.all([service.saveQuickRush(user.id, quickInput), service.saveQuickRush(user.id, quickInput)]);
    expect(await prisma.classicGameResult.count({ where: { userId: user.id } })).toBe(1);
    expect(await prisma.quickRushGameResult.count({ where: { userId: user.id } })).toBe(1);
    await service.saveClassic(user.id, { ...classicInput, idempotencyKey: crypto.randomUUID() });
    await new ProgressionService(prisma).rebuild(user.id, true);
    expect(await prisma.classicGameResult.count({ where: { userId: user.id, verified: false } })).toBe(2);
    expect(await prisma.progressionLedgerEntry.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.achievementUnlock.count({ where: { userId: user.id } })).toBe(0);
    expect((await new AccountService(prisma).history(other.id, {})).items).toHaveLength(0);
  });
});
