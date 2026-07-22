import type { AchievementKey, ProgressionReason, ProgressionSourceType } from "@prisma/client";

export const MAX_LEVEL = 100;
export const XP_PER_LEVEL_STEP = 100;

export interface LevelProgress {
  totalXp: number;
  currentLevel: number;
  currentLevelStartingXp: number;
  nextLevelRequiredXp: number | null;
  xpInsideCurrentLevel: number;
  percentageToNextLevel: number;
}

export function levelStartingXp(level: number): number {
  const bounded = Math.max(1, Math.min(MAX_LEVEL, Math.trunc(level)));
  return XP_PER_LEVEL_STEP * bounded * (bounded - 1) / 2;
}

export function calculateLevelProgress(value: number): LevelProgress {
  const totalXp = Math.max(0, Math.trunc(Number.isFinite(value) ? value : 0));
  let currentLevel = 1;
  while (currentLevel < MAX_LEVEL && totalXp >= levelStartingXp(currentLevel + 1)) currentLevel += 1;
  const currentLevelStartingXp = levelStartingXp(currentLevel);
  if (currentLevel === MAX_LEVEL) {
    return { totalXp, currentLevel, currentLevelStartingXp, nextLevelRequiredXp: null,
      xpInsideCurrentLevel: Math.max(0, totalXp - currentLevelStartingXp), percentageToNextLevel: 100 };
  }
  const nextLevelRequiredXp = levelStartingXp(currentLevel + 1);
  const xpInsideCurrentLevel = totalXp - currentLevelStartingXp;
  const span = nextLevelRequiredXp - currentLevelStartingXp;
  return { totalXp, currentLevel, currentLevelStartingXp, nextLevelRequiredXp, xpInsideCurrentLevel,
    percentageToNextLevel: Math.max(0, Math.min(100, Math.floor(xpInsideCurrentLevel * 100 / span))) };
}

export function classicCompletionXp(correctCount: number): number {
  return 100 + Math.max(0, Math.min(10, Math.trunc(correctCount))) * 10;
}

export function quickRushCompletionXp(correctCount: number): number {
  return 80 + Math.max(0, Math.min(20, Math.trunc(correctCount))) * 5;
}

export function dailyCompletionXp(correctCount: number, endingStreak: number): number {
  return 120 + Math.max(0, Math.min(5, Math.trunc(correctCount))) * 12
    + Math.max(0, Math.min(7, Math.trunc(endingStreak))) * 5;
}

export const ACHIEVEMENTS: readonly { key: AchievementKey; titleKey: string; conditionKey: string }[] = [
  { key: "FIRST_GAME", titleKey: "firstGame", conditionKey: "firstGameCondition" },
  { key: "FIRST_CLASSIC_COMPLETION", titleKey: "firstClassic", conditionKey: "firstClassicCondition" },
  { key: "FIRST_QUICK_RUSH_COMPLETION", titleKey: "firstQuickRush", conditionKey: "firstQuickRushCondition" },
  { key: "FIRST_DAILY_COMPLETION", titleKey: "firstDaily", conditionKey: "firstDailyCondition" },
  { key: "DAILY_STREAK_3", titleKey: "dailyStreak3", conditionKey: "dailyStreak3Condition" },
  { key: "DAILY_STREAK_7", titleKey: "dailyStreak7", conditionKey: "dailyStreak7Condition" },
  { key: "CLASSIC_PERFECT", titleKey: "classicPerfect", conditionKey: "classicPerfectCondition" },
  { key: "QUICK_RUSH_ALL_WORDS", titleKey: "quickAllWords", conditionKey: "quickAllWordsCondition" },
  { key: "TEN_GAMES_COMPLETED", titleKey: "tenGames", conditionKey: "tenGamesCondition" },
  { key: "FIFTY_GAMES_COMPLETED", titleKey: "fiftyGames", conditionKey: "fiftyGamesCondition" },
] as const;

export interface AchievementFacts {
  classicCompleted: number;
  quickRushCompleted: number;
  dailyCompleted: number;
  longestDailyStreak: number;
  hasPerfectClassic: boolean;
  hasQuickRushAllWords: boolean;
}

export function eligibleAchievementKeys(facts: AchievementFacts): AchievementKey[] {
  const total = facts.classicCompleted + facts.quickRushCompleted + facts.dailyCompleted;
  const keys: AchievementKey[] = [];
  if (total >= 1) keys.push("FIRST_GAME");
  if (facts.classicCompleted >= 1) keys.push("FIRST_CLASSIC_COMPLETION");
  if (facts.quickRushCompleted >= 1) keys.push("FIRST_QUICK_RUSH_COMPLETION");
  if (facts.dailyCompleted >= 1) keys.push("FIRST_DAILY_COMPLETION");
  if (facts.longestDailyStreak >= 3) keys.push("DAILY_STREAK_3");
  if (facts.longestDailyStreak >= 7) keys.push("DAILY_STREAK_7");
  if (facts.hasPerfectClassic) keys.push("CLASSIC_PERFECT");
  if (facts.hasQuickRushAllWords) keys.push("QUICK_RUSH_ALL_WORDS");
  if (total >= 10) keys.push("TEN_GAMES_COMPLETED");
  if (total >= 50) keys.push("FIFTY_GAMES_COMPLETED");
  return keys;
}

export const SOURCE_REASON: Readonly<Record<ProgressionSourceType, ProgressionReason>> = {
  CLASSIC: "CLASSIC_COMPLETION",
  QUICK_RUSH: "QUICK_RUSH_COMPLETION",
  DAILY_CHALLENGE: "DAILY_COMPLETION",
};
