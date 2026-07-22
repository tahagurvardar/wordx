import { GAME_CONFIG } from "@/config/game";
import { calculateBaseScore } from "@/domain/scoring";
import type { Difficulty } from "@/domain/types";

export interface QuickRushScoreBreakdown {
  base: number;
  speedBonus: number;
  total: number;
}

export function calculateQuickRushSpeedBonus(responseMilliseconds: number): number {
  const windowMilliseconds = GAME_CONFIG.quickRush.speedBonusWindowSeconds * 1_000;
  if (windowMilliseconds <= 0) return 0;
  const elapsed = Math.max(0, Math.floor(responseMilliseconds));
  const fraction = Math.max(0, Math.min(1, 1 - elapsed / windowMilliseconds));
  return Math.max(0, Math.floor(fraction * GAME_CONFIG.quickRush.speedBonusCap));
}

export function calculateQuickRushCorrectScore(
  wordLength: number,
  difficulty: Difficulty,
  responseMilliseconds: number,
): QuickRushScoreBreakdown {
  const base = calculateBaseScore(wordLength, difficulty);
  const speedBonus = calculateQuickRushSpeedBonus(responseMilliseconds);
  return {
    base,
    speedBonus,
    total: Math.max(
      0,
      Math.min(base + speedBonus, GAME_CONFIG.quickRush.correctScoreCap),
    ),
  };
}
