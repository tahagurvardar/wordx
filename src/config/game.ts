import type { GameConfig } from "@/domain/types";

export const GAME_CONFIG = {
  classic: {
    rounds: 10,
    roundSeconds: 75,
    freezeSeconds: 5,
    freezesPerGame: 1,
  },
  quickRush: {
    sessionSeconds: 60,
    incorrectTimePenaltySeconds: 2,
    skipTimePenaltySeconds: 1,
    transitionMilliseconds: 650,
    speedBonusWindowSeconds: 12,
    speedBonusCap: 200,
    correctScoreCap: 2_200,
  },
  daily: {
    rounds: 5,
    roundSeconds: 25,
    revealsPerChallenge: 1,
    rulesVersion: "daily-r1",
    contentVersion: "daily-v1",
    challengeEpoch: "2026-01-01",
    progressHistoryLimit: 90,
    cookieMaxAgeSeconds: 6 * 60 * 60,
  },
  scoring: {
    pointsPerLetter: 100,
    difficultyBonus: { easy: 100, medium: 300, hard: 600 },
    maxBaseScore: 2_000,
    revealPenaltyRate: 0.18,
    maxRevealPenaltyRate: 0.72,
    incorrectGuessPenaltyRate: 0.1,
    maxIncorrectPenaltyRate: 0.5,
    timeBonusCap: 300,
    comboStep: 75,
    comboCap: 300,
    comboStreakCap: 5,
    riskMultiplier: 1.5,
  },
} as const satisfies GameConfig;
