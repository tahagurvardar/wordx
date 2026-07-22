import { describe, expect, it } from "vitest";
import { summarizeDailyProgress } from "@/domain/daily-progress";
import type { DailyCompletionRecord } from "@/domain/repositories";

const record = (date: string): DailyCompletionRecord => ({
  schemaVersion: 1, locale: "en", date, challengeNumber: 1, score: 0,
  correctRounds: 0, timedOutRounds: 5, incorrectGuesses: 0, revealsUsed: 0,
  revealRound: null, bestCombo: 0, averageCorrectMilliseconds: null,
  completedAt: `${date}T12:00:00.000Z`, rulesVersion: "daily-r1", contentVersion: "daily-v1",
  rounds: Array.from({ length: 5 }, (_, index) => ({
    wordId: `word-${index}`, outcome: "timed-out" as const, responseMilliseconds: 25_000,
    incorrectGuesses: 0, revealUsed: false,
    score: { base: 0, revealPenalty: 0, incorrectGuessPenalty: 0, timeBonus: 0, comboBonus: 0, riskMultiplier: 0, total: 0 },
  })),
});

describe("Daily progress", () => {
  it("deduplicates dates and calculates current and best streaks", () => {
    const summary = summarizeDailyProgress([
      record("2026-01-01"), record("2026-01-02"), record("2026-01-02"),
      record("2026-01-05"), record("2026-01-06"), record("2026-01-07"),
    ]);
    expect(summary.completions).toHaveLength(5);
    expect(summary.currentStreak).toBe(3);
    expect(summary.bestStreak).toBe(3);
  });
});
