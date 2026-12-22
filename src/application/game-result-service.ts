import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { developmentWords } from "@/content/fixtures";
import { calculateClassicStatistics, restoreClassicSnapshot, type ClassicSessionState } from "@/domain/classic";
import { calculateQuickRushStatistics, restoreQuickRushSnapshot, type QuickRushState } from "@/domain/quick-rush";
import { calculateQuickRushCorrectScore } from "@/domain/quick-rush-scoring";
import { calculateBaseScore, calculateRoundScore } from "@/domain/scoring";
import { selectClassicWordsFromSeed, selectQuickRushWordsFromSeed } from "@/domain/selection";
import type { SupportedLocale } from "@/domain/types";
import { processProgressionTx } from "@/application/progression-service";

const completionInputSchema = z.object({
  idempotencyKey: z.string().uuid(),
  snapshot: z.string().min(1).max(100_000),
}).strict();

export class ResultValidationError extends Error {}

const language = (locale: SupportedLocale) => locale === "tr" ? "TR" as const : "EN" as const;
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

export function verifyClassicCompletion(input: unknown): { idempotencyKey: string; state: ClassicSessionState } {
  const parsed = completionInputSchema.parse(input);
  const state = restoreClassicSnapshot(parsed.snapshot, Date.now(), developmentWords);
  if (!state || state.phase !== "completed" || state.rounds.length !== 10) throw new ResultValidationError("Invalid Classic completion.");
  const expectedWords = selectClassicWordsFromSeed(developmentWords, state.locale, state.seed).map((word) => word.id);
  if (!same(state.wordIds, expectedWords)) throw new ResultValidationError("Classic word sequence is not authoritative.");
  let combo = 0;
  let total = 0;
  for (const [index, round] of state.rounds.entries()) {
    const word = developmentWords.find((entry) => entry.id === round.wordId);
    if (!word || round.roundNumber !== index + 1 || round.remainingSeconds > state.roundSeconds) throw new ResultValidationError("Invalid Classic round.");
    const correct = round.outcome === "correct";
    combo = correct ? Math.min(combo + 1, 5) : 0;
    const score = calculateRoundScore({
      baseScore: calculateBaseScore([...word.answerDisplay].length, word.difficulty),
      revealedLetters: round.revealedIndices.length,
      incorrectGuesses: round.incorrectGuesses,
      remainingSeconds: round.remainingSeconds,
      totalSeconds: state.roundSeconds,
      comboStreak: combo,
      riskAnswer: round.riskActivated,
      correct,
    });
    if (!same(score, round.score) || round.comboAfter !== combo) throw new ResultValidationError("Classic score mismatch.");
    total += score.total;
  }
  if (total !== state.score) throw new ResultValidationError("Classic total mismatch.");
  return { idempotencyKey: parsed.idempotencyKey, state };
}

export function verifyQuickRushCompletion(input: unknown): { idempotencyKey: string; state: QuickRushState } {
  const parsed = completionInputSchema.parse(input);
  const state = restoreQuickRushSnapshot(parsed.snapshot, Date.now(), developmentWords);
  if (!state || state.phase !== "completed" || !state.completionReason || state.completedAtMs === null) throw new ResultValidationError("Invalid Quick Rush completion.");
  const expectedWords = selectQuickRushWordsFromSeed(developmentWords, state.locale, state.seed).map((word) => word.id);
  if (!same(state.wordIds, expectedWords)) throw new ResultValidationError("Quick Rush word sequence is not authoritative.");
  if (state.completionReason === "pool_completed" && state.results.length !== state.wordIds.length) {
    throw new ResultValidationError("Quick Rush pool completion is incomplete.");
  }
  if (state.completionReason === "timer_expired" && (state.results.at(-1)?.outcome !== "timed_out" || state.completedAtMs < state.deadlineMs)) {
    throw new ResultValidationError("Quick Rush timer completion is invalid.");
  }
  let total = 0;
  for (const result of state.results) {
    const word = developmentWords.find((entry) => entry.id === result.wordId);
    if (!word || result.responseMs > state.sessionSeconds * 1_000) throw new ResultValidationError("Invalid Quick Rush result.");
    const score = result.outcome === "correct"
      ? calculateQuickRushCorrectScore([...word.answerDisplay].length, word.difficulty, result.responseMs)
      : { base: 0, speedBonus: 0, total: 0 };
    if (!same(score, result.score)) throw new ResultValidationError("Quick Rush score mismatch.");
    total += score.total;
  }
  if (total !== state.score || state.results.reduce((sum, result) => sum + result.incorrectAttempts, 0) !== state.incorrectAttempts) {
    throw new ResultValidationError("Quick Rush total mismatch.");
  }
  return { idempotencyKey: parsed.idempotencyKey, state };
}

export async function persistClassic(tx: Prisma.TransactionClient, userId: string, idempotencyKey: string, state: ClassicSessionState, verified: boolean, contentVersion = "fixtures-v1") {
  if (state.phase !== "completed") throw new ResultValidationError("Incomplete game.");
  const stats = calculateClassicStatistics(state);
  const completedAt = verified ? new Date(state.clockNowMs) : new Date();
  const durationMs = state.rounds.reduce((sum, round) => sum + round.responseMs, 0);
  const result = await tx.classicGameResult.create({ data: {
    verified, userId, idempotencyKey, language: language(state.locale), seed: state.seed, score: stats.totalScore,
    startedAt: new Date(completedAt.getTime() - durationMs), completedAt, durationMs,
    correctCount: stats.correctRounds, timedOutCount: stats.timedOutRounds, failedRiskCount: stats.failedRounds,
    incorrectCount: state.rounds.reduce((sum, round) => sum + round.incorrectGuesses, 0), revealCount: stats.totalRevealedLetters,
    freezeUsed: stats.freezeUsed, riskAttemptCount: stats.riskAttempts, riskCorrectCount: stats.riskCorrect, bestCombo: stats.bestCombo,
    rulesVersion: "classic-r1", contentVersion,
    rounds: { create: state.rounds.map((round) => ({
      position: round.roundNumber, wordId: round.wordId, outcome: round.outcome, responseMs: round.responseMs,
      remainingSeconds: round.remainingSeconds, incorrectGuesses: round.incorrectGuesses, revealedIndices: [...round.revealedIndices],
      freezeUsed: round.freezeUsed, riskActivated: round.riskActivated, riskCorrect: round.riskCorrect, comboAfter: round.comboAfter,
      baseScore: round.score.base, revealPenalty: round.score.revealPenalty, incorrectPenalty: round.score.incorrectGuessPenalty,
      timeBonus: round.score.timeBonus, comboBonus: round.score.comboBonus, riskMultiplierBps: Math.round(round.score.riskMultiplier * 10_000), score: round.score.total,
    })) },
    }});
  if (verified) await processProgressionTx(tx, userId, "CLASSIC", result.id);
  return result;
}

export async function persistQuickRush(tx: Prisma.TransactionClient, userId: string, idempotencyKey: string, state: QuickRushState, verified: boolean, contentVersion = "fixtures-v1") {
  if (state.phase !== "completed") throw new ResultValidationError("Incomplete game.");
  const stats = calculateQuickRushStatistics(state);
  let streak = 0;
  let bestStreak = 0;
  for (const result of state.results) { streak = result.outcome === "correct" ? streak + 1 : 0; bestStreak = Math.max(bestStreak, streak); }
  const result = await tx.quickRushGameResult.create({ data: {
    verified, userId, idempotencyKey, language: language(state.locale), seed: state.seed, score: stats.totalScore,
    completionReason: state.completionReason!, startedAt: new Date(state.startedAtMs), completedAt: new Date(state.completedAtMs!),
    durationMs: stats.durationMs, correctCount: stats.correctAnswers, skippedCount: stats.skippedWords,
    timedOutCount: state.results.filter((result) => result.outcome === "timed_out").length,
    incorrectCount: stats.incorrectAttempts, fastestCorrectMs: stats.fastestCorrectMs, averageCorrectMs: stats.correctAnswers ? stats.averageCorrectMs : null,
    bestStreak, rulesVersion: "quick-rush-r1", contentVersion,
    words: { create: state.results.map((result) => ({ position: result.sequence, wordId: result.wordId, outcome: result.outcome,
      responseMs: result.responseMs, incorrectAttempts: result.incorrectAttempts, penaltySeconds: result.penaltySeconds,
      baseScore: result.score.base, speedBonus: result.score.speedBonus, score: result.score.total })) },
    }});
  if (verified) await processProgressionTx(tx, userId, "QUICK_RUSH", result.id);
  return result;
}

export class GameResultService {
  constructor(private readonly prisma: PrismaClient) {}

  async saveClassic(userId: string, input: unknown) {
    const { idempotencyKey, state } = verifyClassicCompletion(input);
    try {
      return await this.prisma.$transaction((tx) => persistClassic(tx, userId, idempotencyKey, state, false));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return this.prisma.classicGameResult.findFirstOrThrow({ where: { userId, idempotencyKey, verified: false } });
      }
      throw error;
    }
  }

  async saveQuickRush(userId: string, input: unknown) {
    const { idempotencyKey, state } = verifyQuickRushCompletion(input);
    try {
      return await this.prisma.$transaction((tx) => persistQuickRush(tx, userId, idempotencyKey, state, false));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return this.prisma.quickRushGameResult.findFirstOrThrow({ where: { userId, idempotencyKey, verified: false } });
      }
      throw error;
    }
  }
}
