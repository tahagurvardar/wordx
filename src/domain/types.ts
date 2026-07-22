export type SupportedLocale = "tr" | "en";

export type GameMode = "classic" | "quick-rush" | "daily-challenge";

export type Difficulty = "easy" | "medium" | "hard";

export type FocusAction =
  | "answer-input"
  | "reveal"
  | "freeze"
  | "risk-answer"
  | "skip";

export interface WordEntry {
  id: string;
  language: SupportedLocale;
  answerDisplay: string;
  answerNormalized: string;
  clue: string;
  category: string;
  difficulty: Difficulty;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface GameConfig {
  classic: {
    rounds: number;
    roundSeconds: number;
    freezeSeconds: number;
    freezesPerGame: number;
  };
  quickRush: {
    sessionSeconds: number;
    incorrectTimePenaltySeconds: number;
    skipTimePenaltySeconds: number;
    transitionMilliseconds: number;
    speedBonusWindowSeconds: number;
    speedBonusCap: number;
    correctScoreCap: number;
  };
  daily: {
    rounds: number;
    roundSeconds: number;
    revealsPerChallenge: number;
    rulesVersion: string;
    contentVersion: string;
    challengeEpoch: string;
    progressHistoryLimit: number;
    cookieMaxAgeSeconds: number;
  };
  scoring: {
    pointsPerLetter: number;
    difficultyBonus: Record<Difficulty, number>;
    maxBaseScore: number;
    revealPenaltyRate: number;
    maxRevealPenaltyRate: number;
    incorrectGuessPenaltyRate: number;
    maxIncorrectPenaltyRate: number;
    timeBonusCap: number;
    comboStep: number;
    comboCap: number;
    comboStreakCap: number;
    riskMultiplier: number;
  };
}

export interface ScoreBreakdown {
  base: number;
  revealPenalty: number;
  incorrectGuessPenalty: number;
  timeBonus: number;
  comboBonus: number;
  riskMultiplier: number;
  total: number;
}

export interface GuessResult {
  guessDisplay: string;
  guessNormalized: string | null;
  valid: boolean;
  correct: boolean;
  riskAnswer: boolean;
  score: ScoreBreakdown;
}

export interface RoundState {
  roundNumber: number;
  wordId: string;
  startedAt: Date;
  endedAt: Date | null;
  remainingSeconds: number;
  revealedIndices: readonly number[];
  incorrectGuesses: number;
  riskLocked: boolean;
  completed: boolean;
}

export interface GameSession {
  id: string;
  locale: SupportedLocale;
  mode: GameMode;
  seed: string;
  score: number;
  combo: number;
  usedWordIds: readonly string[];
  rounds: readonly RoundState[];
  startedAt: Date;
  endedAt: Date | null;
}
