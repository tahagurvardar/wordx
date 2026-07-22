import { z } from "zod";
import { GAME_CONFIG } from "@/config/game";
import type { DailyCompletionRecord, DailyProgressSummary } from "@/domain/repositories";

const scoreSchema = z.object({
  base: z.number().int().nonnegative(),
  revealPenalty: z.number().int().nonnegative(),
  incorrectGuessPenalty: z.number().int().nonnegative(),
  timeBonus: z.number().int().nonnegative(),
  comboBonus: z.number().int().nonnegative(),
  riskMultiplier: z.number().nonnegative(),
  total: z.number().int().nonnegative(),
});

export const dailyCompletionRecordSchema = z.object({
  schemaVersion: z.literal(1),
  locale: z.enum(["tr", "en"]),
  date: z.iso.date(),
  challengeNumber: z.number().int().positive(),
  score: z.number().int().nonnegative(),
  correctRounds: z.number().int().min(0).max(GAME_CONFIG.daily.rounds),
  timedOutRounds: z.number().int().min(0).max(GAME_CONFIG.daily.rounds),
  incorrectGuesses: z.number().int().nonnegative(),
  revealsUsed: z.number().int().min(0).max(GAME_CONFIG.daily.revealsPerChallenge),
  revealRound: z.number().int().min(1).max(GAME_CONFIG.daily.rounds).nullable(),
  bestCombo: z.number().int().nonnegative(),
  averageCorrectMilliseconds: z.number().int().nonnegative().nullable(),
  completedAt: z.iso.datetime(),
  rulesVersion: z.string().min(1),
  contentVersion: z.string().min(1),
  rounds: z.array(z.object({
    wordId: z.string().min(1),
    outcome: z.enum(["correct", "timed-out"]),
    responseMilliseconds: z.number().int().nonnegative(),
    incorrectGuesses: z.number().int().nonnegative(),
    revealUsed: z.boolean(),
    score: scoreSchema,
  })).length(GAME_CONFIG.daily.rounds),
});

const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00.000Z`) / 86_400_000);

export function summarizeDailyProgress(records: readonly DailyCompletionRecord[]): DailyProgressSummary {
  const unique = [...new Map(records.map((record) => [record.date, record])).values()]
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-GAME_CONFIG.daily.progressHistoryLimit);
  let bestStreak = 0;
  let streak = 0;
  let previous: number | null = null;
  for (const record of unique) {
    const current = dayNumber(record.date);
    streak = previous !== null && current === previous + 1 ? streak + 1 : 1;
    bestStreak = Math.max(bestStreak, streak);
    previous = current;
  }
  return { currentStreak: unique.length ? streak : 0, bestStreak, completions: unique };
}
