import { describe, expect, it } from "vitest";
import { calculateLevelProgress, classicCompletionXp, dailyCompletionXp, eligibleAchievementKeys, levelStartingXp, MAX_LEVEL, quickRushCompletionXp } from "@/domain/progression";

describe("progression rules", () => {
  it("starts at level one and clamps negative XP", () => {
    expect(calculateLevelProgress(0)).toMatchObject({ totalXp: 0, currentLevel: 1, percentageToNextLevel: 0 });
    expect(calculateLevelProgress(-50).totalXp).toBe(0);
  });
  it("uses deterministic integer thresholds and progress", () => {
    expect(levelStartingXp(2)).toBe(100);
    expect(levelStartingXp(3)).toBe(300);
    expect(calculateLevelProgress(200)).toMatchObject({ currentLevel: 2, xpInsideCurrentLevel: 100, percentageToNextLevel: 50 });
  });
  it("stays safe at the maximum level", () => {
    expect(calculateLevelProgress(Number.MAX_SAFE_INTEGER)).toMatchObject({ currentLevel: MAX_LEVEL, nextLevelRequiredXp: null, percentageToNextLevel: 100 });
  });
  it("bounds all completion awards", () => {
    expect(classicCompletionXp(99)).toBe(200);
    expect(quickRushCompletionXp(99)).toBe(180);
    expect(dailyCompletionXp(99, 99)).toBe(215);
  });
  it("derives multiple achievements from trusted facts", () => {
    expect(eligibleAchievementKeys({ classicCompleted: 42, quickRushCompleted: 1, dailyCompleted: 7, longestDailyStreak: 7, hasPerfectClassic: true, hasQuickRushAllWords: true }))
      .toEqual(expect.arrayContaining(["FIRST_GAME", "DAILY_STREAK_7", "CLASSIC_PERFECT", "QUICK_RUSH_ALL_WORDS", "TEN_GAMES_COMPLETED", "FIFTY_GAMES_COMPLETED"]));
  });
});
