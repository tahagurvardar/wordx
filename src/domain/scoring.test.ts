import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "@/config/game";
import {
  calculateBaseScore,
  calculateComboBonus,
  calculateIncorrectGuessPenalty,
  calculateRevealPenalty,
  calculateRiskMultiplier,
  calculateRoundScore,
  calculateTimeBonus,
} from "@/domain/scoring";

describe("scoring", () => {
  it("derives and caps base score from length and difficulty", () => {
    expect(calculateBaseScore(5, "easy")).toBe(600);
    expect(calculateBaseScore(100, "hard")).toBe(GAME_CONFIG.scoring.maxBaseScore);
  });

  it("applies and caps reveal penalties", () => {
    expect(calculateRevealPenalty(1_000, 1)).toBe(180);
    expect(calculateRevealPenalty(1_000, 100)).toBe(720);
  });

  it("applies and caps incorrect-guess penalties", () => {
    expect(calculateIncorrectGuessPenalty(1_000, 2)).toBe(200);
    expect(calculateIncorrectGuessPenalty(1_000, 100)).toBe(500);
  });

  it("bounds the time bonus at both ends", () => {
    expect(calculateTimeBonus(-10, 60)).toBe(0);
    expect(calculateTimeBonus(30, 60)).toBe(150);
    expect(calculateTimeBonus(500, 60)).toBe(GAME_CONFIG.scoring.timeBonusCap);
    expect(calculateTimeBonus(10, 0)).toBe(0);
  });

  it("caps combo bonuses", () => {
    expect(calculateComboBonus(1)).toBe(0);
    expect(calculateComboBonus(3)).toBe(150);
    expect(calculateComboBonus(100)).toBe(GAME_CONFIG.scoring.comboCap);
  });

  it("uses a risk multiplier only for a correct Risk Answer", () => {
    expect(calculateRiskMultiplier(true, true)).toBe(GAME_CONFIG.scoring.riskMultiplier);
    expect(calculateRiskMultiplier(false, true)).toBe(1);
    expect(calculateRiskMultiplier(true, false)).toBe(0);
  });

  it("multiplies a successful Risk Answer", () => {
    const normal = calculateRoundScore({
      baseScore: 1_000,
      revealedLetters: 0,
      incorrectGuesses: 0,
      remainingSeconds: 0,
      totalSeconds: 60,
      comboStreak: 1,
      riskAnswer: false,
      correct: true,
    });
    const risk = calculateRoundScore({ ...normalInput, riskAnswer: true });
    expect(normal.total).toBe(1_000);
    expect(risk.total).toBe(1_500);
  });

  it("ends a failed Risk Answer with zero points", () => {
    const result = calculateRoundScore({
      ...normalInput,
      remainingSeconds: 60,
      comboStreak: 8,
      riskAnswer: true,
      correct: false,
    });
    expect(result.total).toBe(0);
    expect(result.timeBonus).toBe(0);
    expect(result.comboBonus).toBe(0);
  });

  it("never produces a negative or fractional total", () => {
    const result = calculateRoundScore({
      ...normalInput,
      baseScore: -100.5,
      revealedLetters: 999,
      incorrectGuesses: 999,
      correct: true,
    });
    expect(result.total).toBe(0);
    expect(Number.isInteger(result.total)).toBe(true);
    expect(Object.values(result).every((value) => value >= 0)).toBe(true);
  });
});

const normalInput = {
  baseScore: 1_000,
  revealedLetters: 0,
  incorrectGuesses: 0,
  remainingSeconds: 0,
  totalSeconds: 60,
  comboStreak: 1,
  riskAnswer: false,
  correct: true,
};
