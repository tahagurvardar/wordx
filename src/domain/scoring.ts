import { GAME_CONFIG } from "@/config/game";
import type { Difficulty, ScoreBreakdown } from "@/domain/types";

const integer = (value: number): number => Math.max(0, Math.floor(value));
const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export function calculateBaseScore(
  wordLength: number,
  difficulty: Difficulty,
): number {
  const score =
    integer(wordLength) * GAME_CONFIG.scoring.pointsPerLetter +
    GAME_CONFIG.scoring.difficultyBonus[difficulty];
  return Math.min(score, GAME_CONFIG.scoring.maxBaseScore);
}

export function calculateRevealPenalty(
  baseScore: number,
  revealedLetters: number,
): number {
  const rate = Math.min(
    integer(revealedLetters) * GAME_CONFIG.scoring.revealPenaltyRate,
    GAME_CONFIG.scoring.maxRevealPenaltyRate,
  );
  return Math.min(integer(baseScore), integer(baseScore * rate));
}

export function calculateIncorrectGuessPenalty(
  baseScore: number,
  incorrectGuesses: number,
): number {
  const rate = Math.min(
    integer(incorrectGuesses) * GAME_CONFIG.scoring.incorrectGuessPenaltyRate,
    GAME_CONFIG.scoring.maxIncorrectPenaltyRate,
  );
  return Math.min(integer(baseScore), integer(baseScore * rate));
}

export function calculateTimeBonus(
  remainingSeconds: number,
  totalSeconds: number,
): number {
  if (totalSeconds <= 0) return 0;
  const fraction = clamp(remainingSeconds / totalSeconds, 0, 1);
  return integer(fraction * GAME_CONFIG.scoring.timeBonusCap);
}

export function calculateComboBonus(streak: number): number {
  const earned = Math.max(0, integer(streak) - 1) * GAME_CONFIG.scoring.comboStep;
  return Math.min(earned, GAME_CONFIG.scoring.comboCap);
}

export function calculateRiskMultiplier(
  riskAnswer: boolean,
  correct: boolean,
): number {
  if (!correct) return 0;
  return riskAnswer ? GAME_CONFIG.scoring.riskMultiplier : 1;
}

export interface RoundScoreInput {
  baseScore: number;
  revealedLetters: number;
  incorrectGuesses: number;
  remainingSeconds: number;
  totalSeconds: number;
  comboStreak: number;
  riskAnswer: boolean;
  correct: boolean;
}

export function calculateRoundScore(input: RoundScoreInput): ScoreBreakdown {
  const base = integer(input.baseScore);
  const revealPenalty = calculateRevealPenalty(base, input.revealedLetters);
  const incorrectGuessPenalty = calculateIncorrectGuessPenalty(
    base,
    input.incorrectGuesses,
  );
  const timeBonus = input.correct
    ? calculateTimeBonus(input.remainingSeconds, input.totalSeconds)
    : 0;
  const comboBonus = input.correct ? calculateComboBonus(input.comboStreak) : 0;
  const riskMultiplier = calculateRiskMultiplier(
    input.riskAnswer,
    input.correct,
  );
  const subtotal = Math.max(
    0,
    base - revealPenalty - incorrectGuessPenalty + timeBonus + comboBonus,
  );
  const total = input.correct ? integer(subtotal * riskMultiplier) : 0;

  return {
    base,
    revealPenalty,
    incorrectGuessPenalty,
    timeBonus,
    comboBonus,
    riskMultiplier,
    total,
  };
}
