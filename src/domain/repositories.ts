import type { Difficulty, ScoreBreakdown, SupportedLocale } from "@/domain/types";

export interface DailyWordEntry {
  id: string;
  language: SupportedLocale;
  answerDisplay: string;
  answerNormalized: string;
  clue: string;
  category: string;
  difficulty: Difficulty;
  active: boolean;
  contentVersion: string;
}

export interface DailyRoundProgress {
  wordId: string;
  outcome: "correct" | "timed-out";
  responseMilliseconds: number;
  incorrectGuesses: number;
  revealUsed: boolean;
  score: ScoreBreakdown;
}

export interface DailyCompletionRecord {
  schemaVersion: 1;
  locale: SupportedLocale;
  date: string;
  challengeNumber: number;
  score: number;
  correctRounds: number;
  timedOutRounds: number;
  incorrectGuesses: number;
  revealsUsed: number;
  revealRound: number | null;
  bestCombo: number;
  averageCorrectMilliseconds: number | null;
  completedAt: string;
  rulesVersion: string;
  contentVersion: string;
  rounds: DailyRoundProgress[];
}

export interface DailyProgressSummary {
  currentStreak: number;
  bestStreak: number;
  completions: readonly DailyCompletionRecord[];
}

export interface WordContentRepository {
  listActive(locale: SupportedLocale, contentVersion: string): Promise<readonly DailyWordEntry[]>;
  getByIds(ids: readonly string[], contentVersion: string): Promise<readonly DailyWordEntry[]>;
}

export interface DailyProgressRepository {
  hasOfficialCompletion(locale: SupportedLocale, date: string): Promise<boolean>;
  read(locale: SupportedLocale): Promise<DailyProgressSummary>;
  save(record: DailyCompletionRecord): Promise<DailyProgressSummary>;
}
