import { z } from "zod";
import { GAME_CONFIG } from "@/config/game";
import { validateAnswer } from "@/domain/normalization";
import {
  calculateBaseScore,
  calculateIncorrectGuessPenalty,
  calculateRevealPenalty,
  calculateRoundScore,
} from "@/domain/scoring";
import {
  selectClassicWordsFromSeed,
  selectDeterministicReveal,
} from "@/domain/selection";
import type {
  ScoreBreakdown,
  SupportedLocale,
  WordEntry,
} from "@/domain/types";

export const CLASSIC_SNAPSHOT_VERSION = 1 as const;

export type ClassicPhase =
  | "idle"
  | "active"
  | "resolved"
  | "intermission"
  | "completed";

export type ClassicOutcome = "correct" | "risk_failed" | "timed_out";

export type ClassicFeedback =
  | { kind: "invalid"; reason: "empty" | "internal-space" | "invalid-character" }
  | { kind: "incorrect"; penalty: number }
  | { kind: "reveal"; penalty: number }
  | { kind: "freeze" }
  | { kind: "risk-active" };

export interface ClassicRoundProgress {
  wordId: string;
  startedAtMs: number;
  deadlineMs: number;
  frozenAtMs: number | null;
  frozenUntilMs: number | null;
  revealedIndices: readonly number[];
  incorrectGuesses: number;
  riskActivated: boolean;
}

export interface ClassicRoundResult {
  roundNumber: number;
  wordId: string;
  outcome: ClassicOutcome;
  revealedIndices: readonly number[];
  incorrectGuesses: number;
  attempts: number;
  freezeUsed: boolean;
  riskActivated: boolean;
  riskCorrect: boolean;
  responseMs: number;
  remainingSeconds: number;
  comboAfter: number;
  score: ScoreBreakdown;
}

export interface ClassicSessionState {
  version: typeof CLASSIC_SNAPSHOT_VERSION;
  phase: ClassicPhase;
  locale: SupportedLocale;
  seed: string;
  roundSeconds: number;
  wordIds: readonly string[];
  currentRoundIndex: number;
  score: number;
  combo: number;
  bestCombo: number;
  freezeUsed: boolean;
  rounds: readonly ClassicRoundResult[];
  currentRound: ClassicRoundProgress | null;
  clockNowMs: number;
  feedback: ClassicFeedback | null;
}

export type ClassicAction =
  | { type: "START"; seed: string; locale: SupportedLocale; nowMs: number; roundSeconds?: number }
  | { type: "RESTORE"; state: ClassicSessionState }
  | { type: "TICK"; nowMs: number }
  | { type: "SUBMIT_GUESS"; guess: string; nowMs: number }
  | { type: "REVEAL"; nowMs: number }
  | { type: "FREEZE"; nowMs: number }
  | { type: "ACTIVATE_RISK"; nowMs: number }
  | { type: "ADVANCE"; nowMs: number }
  | { type: "BEGIN_ROUND"; nowMs: number }
  | { type: "RETURN_TO_MODES" };

export function createIdleClassicState(locale: SupportedLocale): ClassicSessionState {
  return {
    version: CLASSIC_SNAPSHOT_VERSION,
    phase: "idle",
    locale,
    seed: "",
    roundSeconds: GAME_CONFIG.classic.roundSeconds,
    wordIds: [],
    currentRoundIndex: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    freezeUsed: false,
    rounds: [],
    currentRound: null,
    clockNowMs: 0,
    feedback: null,
  };
}

function finiteInteger(value: number): number {
  return Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
}

function findWord(state: ClassicSessionState, words: readonly WordEntry[]): WordEntry | null {
  const id = state.currentRound?.wordId ?? state.wordIds[state.currentRoundIndex];
  return words.find((word) => word.id === id) ?? null;
}

function createRound(state: ClassicSessionState, nowMs: number): ClassicRoundProgress | null {
  const wordId = state.wordIds[state.currentRoundIndex];
  if (!wordId) return null;
  return {
    wordId,
    startedAtMs: nowMs,
    deadlineMs: nowMs + state.roundSeconds * 1_000,
    frozenAtMs: null,
    frozenUntilMs: null,
    revealedIndices: [],
    incorrectGuesses: 0,
    riskActivated: false,
  };
}

export function getRemainingMilliseconds(state: ClassicSessionState, nowMs: number): number {
  const round = state.currentRound;
  if (!round || state.phase !== "active") return 0;
  const effectiveNow =
    round.frozenUntilMs !== null && nowMs < round.frozenUntilMs
      ? round.frozenUntilMs
      : nowMs;
  return Math.max(0, round.deadlineMs - effectiveNow);
}

export function getRemainingSeconds(state: ClassicSessionState, nowMs: number): number {
  return Math.max(0, Math.ceil(getRemainingMilliseconds(state, nowMs) / 1_000));
}

export function getFreezeRemainingMilliseconds(
  state: ClassicSessionState,
  nowMs: number,
): number {
  return Math.max(0, (state.currentRound?.frozenUntilMs ?? 0) - nowMs);
}

function responseMilliseconds(round: ClassicRoundProgress, nowMs: number): number {
  const frozenDuration =
    round.frozenAtMs === null || round.frozenUntilMs === null
      ? 0
      : Math.max(0, Math.min(nowMs, round.frozenUntilMs) - round.frozenAtMs);
  return finiteInteger(nowMs - round.startedAtMs - frozenDuration);
}

function resolveRound(
  state: ClassicSessionState,
  words: readonly WordEntry[],
  nowMs: number,
  outcome: ClassicOutcome,
): ClassicSessionState {
  const round = state.currentRound;
  const word = findWord(state, words);
  if (!round || !word || state.phase !== "active") return state;

  const correct = outcome === "correct";
  const nextCombo = correct
    ? Math.min(state.combo + 1, GAME_CONFIG.scoring.comboStreakCap)
    : 0;
  const remainingSeconds = getRemainingSeconds(state, nowMs);
  const riskFailureGuess = outcome === "risk_failed" ? 1 : 0;
  const incorrectGuesses = round.incorrectGuesses + riskFailureGuess;
  const score = calculateRoundScore({
    baseScore: calculateBaseScore(Array.from(word.answerDisplay).length, word.difficulty),
    revealedLetters: round.revealedIndices.length,
    incorrectGuesses,
    remainingSeconds,
    totalSeconds: state.roundSeconds,
    comboStreak: nextCombo,
    riskAnswer: round.riskActivated,
    correct,
  });
  const result: ClassicRoundResult = {
    roundNumber: state.currentRoundIndex + 1,
    wordId: round.wordId,
    outcome,
    revealedIndices: [...round.revealedIndices],
    incorrectGuesses,
    attempts: incorrectGuesses + (correct ? 1 : 0),
    freezeUsed: round.frozenAtMs !== null,
    riskActivated: round.riskActivated,
    riskCorrect: correct && round.riskActivated,
    responseMs: responseMilliseconds(round, nowMs),
    remainingSeconds,
    comboAfter: nextCombo,
    score,
  };

  return {
    ...state,
    phase: "resolved",
    score: Math.max(0, state.score + score.total),
    combo: nextCombo,
    bestCombo: Math.max(state.bestCombo, nextCombo),
    rounds: [...state.rounds, result],
    clockNowMs: nowMs,
    feedback: null,
  };
}

function expireIfNeeded(
  state: ClassicSessionState,
  words: readonly WordEntry[],
  nowMs: number,
): ClassicSessionState {
  if (state.phase !== "active") return state;
  if (getRemainingMilliseconds(state, nowMs) > 0) {
    return state.clockNowMs === nowMs ? state : { ...state, clockNowMs: nowMs };
  }
  return resolveRound(state, words, nowMs, "timed_out");
}

export function transitionClassic(
  state: ClassicSessionState,
  action: ClassicAction,
  words: readonly WordEntry[],
): ClassicSessionState {
  if (action.type === "RESTORE") return action.state;
  if (action.type === "RETURN_TO_MODES") {
    return state.phase === "completed" ? createIdleClassicState(state.locale) : state;
  }
  if (action.type === "START") {
    if (state.phase !== "idle" && state.phase !== "completed") return state;
    const selected = selectClassicWordsFromSeed(words, action.locale, action.seed);
    if (selected.length !== GAME_CONFIG.classic.rounds) return state;
    const started: ClassicSessionState = {
      ...createIdleClassicState(action.locale),
      phase: "active",
      seed: action.seed,
      roundSeconds: finiteInteger(action.roundSeconds ?? GAME_CONFIG.classic.roundSeconds) || 1,
      wordIds: selected.map((word) => word.id),
      clockNowMs: action.nowMs,
    };
    return { ...started, currentRound: createRound(started, action.nowMs) };
  }
  if (action.type === "BEGIN_ROUND") {
    if (state.phase !== "intermission") return state;
    const currentRound = createRound(state, action.nowMs);
    return currentRound
      ? { ...state, phase: "active", currentRound, clockNowMs: action.nowMs, feedback: null }
      : { ...state, phase: "completed", currentRound: null, clockNowMs: action.nowMs };
  }
  if (action.type === "ADVANCE") {
    if (state.phase !== "resolved") return state;
    if (state.currentRoundIndex >= state.wordIds.length - 1) {
      return { ...state, phase: "completed", currentRound: null, clockNowMs: action.nowMs };
    }
    return {
      ...state,
      phase: "intermission",
      currentRoundIndex: state.currentRoundIndex + 1,
      currentRound: null,
      clockNowMs: action.nowMs,
      feedback: null,
    };
  }

  const current = expireIfNeeded(state, words, action.nowMs);
  if (current.phase !== "active" || !current.currentRound) return current;
  if (action.type === "TICK") return current;

  const round = current.currentRound;
  const word = findWord(current, words);
  if (!word) return current;

  if (action.type === "FREEZE") {
    if (current.freezeUsed || round.frozenUntilMs !== null) return current;
    const durationMs = GAME_CONFIG.classic.freezeSeconds * 1_000;
    return {
      ...current,
      freezeUsed: true,
      currentRound: {
        ...round,
        deadlineMs: round.deadlineMs + durationMs,
        frozenAtMs: action.nowMs,
        frozenUntilMs: action.nowMs + durationMs,
      },
      feedback: { kind: "freeze" },
    };
  }

  if (action.type === "ACTIVATE_RISK") {
    if (round.riskActivated) return current;
    return {
      ...current,
      currentRound: { ...round, riskActivated: true },
      feedback: { kind: "risk-active" },
    };
  }

  if (action.type === "REVEAL") {
    if (round.riskActivated) return current;
    const index = selectDeterministicReveal(
      word.answerDisplay,
      round.revealedIndices,
      `${current.seed}:round:${current.currentRoundIndex}`,
    );
    if (index === null || index < 0 || index >= Array.from(word.answerDisplay).length) return current;
    const base = calculateBaseScore(Array.from(word.answerDisplay).length, word.difficulty);
    const oldPenalty = calculateRevealPenalty(base, round.revealedIndices.length);
    const newPenalty = calculateRevealPenalty(base, round.revealedIndices.length + 1);
    return {
      ...current,
      currentRound: {
        ...round,
        revealedIndices: [...round.revealedIndices, index].sort((a, b) => a - b),
      },
      feedback: { kind: "reveal", penalty: Math.max(0, newPenalty - oldPenalty) },
    };
  }

  if (action.type === "SUBMIT_GUESS") {
    const validation = validateAnswer(action.guess, current.locale);
    if (!validation.valid || validation.normalized === null) {
      return {
        ...current,
        feedback: { kind: "invalid", reason: validation.reason ?? "invalid-character" },
      };
    }
    if (validation.normalized === word.answerNormalized) {
      return resolveRound(current, words, action.nowMs, "correct");
    }
    if (round.riskActivated) {
      return resolveRound(current, words, action.nowMs, "risk_failed");
    }
    const base = calculateBaseScore(Array.from(word.answerDisplay).length, word.difficulty);
    const oldPenalty = calculateIncorrectGuessPenalty(base, round.incorrectGuesses);
    const newPenalty = calculateIncorrectGuessPenalty(base, round.incorrectGuesses + 1);
    return {
      ...current,
      currentRound: { ...round, incorrectGuesses: round.incorrectGuesses + 1 },
      feedback: { kind: "incorrect", penalty: Math.max(0, newPenalty - oldPenalty) },
    };
  }

  return current;
}

const scoreSchema = z.object({
  base: z.number().int().nonnegative(),
  revealPenalty: z.number().int().nonnegative(),
  incorrectGuessPenalty: z.number().int().nonnegative(),
  timeBonus: z.number().int().nonnegative(),
  comboBonus: z.number().int().nonnegative(),
  riskMultiplier: z.number().nonnegative(),
  total: z.number().int().nonnegative(),
});

const roundResultSchema = z.object({
  roundNumber: z.number().int().min(1).max(GAME_CONFIG.classic.rounds),
  wordId: z.string().min(1),
  outcome: z.enum(["correct", "risk_failed", "timed_out"]),
  revealedIndices: z.array(z.number().int().nonnegative()),
  incorrectGuesses: z.number().int().nonnegative(),
  attempts: z.number().int().nonnegative(),
  freezeUsed: z.boolean(),
  riskActivated: z.boolean(),
  riskCorrect: z.boolean(),
  responseMs: z.number().int().nonnegative(),
  remainingSeconds: z.number().int().nonnegative(),
  comboAfter: z.number().int().nonnegative().max(GAME_CONFIG.scoring.comboStreakCap),
  score: scoreSchema,
});

const roundProgressSchema = z.object({
  wordId: z.string().min(1),
  startedAtMs: z.number().finite(),
  deadlineMs: z.number().finite(),
  frozenAtMs: z.number().finite().nullable(),
  frozenUntilMs: z.number().finite().nullable(),
  revealedIndices: z.array(z.number().int().nonnegative()),
  incorrectGuesses: z.number().int().nonnegative(),
  riskActivated: z.boolean(),
});

const snapshotSchema = z
  .object({
    version: z.literal(CLASSIC_SNAPSHOT_VERSION),
    phase: z.enum(["active", "resolved", "intermission", "completed"]),
    locale: z.enum(["tr", "en"]),
    seed: z.string().min(1).max(160),
    roundSeconds: z.number().int().positive().max(600),
    wordIds: z.array(z.string().min(1)).length(GAME_CONFIG.classic.rounds),
    currentRoundIndex: z.number().int().min(0).max(GAME_CONFIG.classic.rounds - 1),
    score: z.number().int().nonnegative(),
    combo: z.number().int().nonnegative().max(GAME_CONFIG.scoring.comboStreakCap),
    bestCombo: z.number().int().nonnegative().max(GAME_CONFIG.scoring.comboStreakCap),
    freezeUsed: z.boolean(),
    rounds: z.array(roundResultSchema).max(GAME_CONFIG.classic.rounds),
    currentRound: roundProgressSchema.nullable(),
    clockNowMs: z.number().finite(),
  })
  .superRefine((snapshot, context) => {
    if (new Set(snapshot.wordIds).size !== snapshot.wordIds.length) {
      context.addIssue({ code: "custom", path: ["wordIds"], message: "Duplicate words." });
    }
    const needsRound = snapshot.phase === "active" || snapshot.phase === "resolved";
    if (needsRound !== (snapshot.currentRound !== null)) {
      context.addIssue({ code: "custom", path: ["currentRound"], message: "Round does not match phase." });
    }
    if (snapshot.rounds.length !== (snapshot.phase === "resolved" ? snapshot.currentRoundIndex + 1 : snapshot.currentRoundIndex)) {
      if (!(snapshot.phase === "completed" && snapshot.rounds.length === GAME_CONFIG.classic.rounds)) {
        context.addIssue({ code: "custom", path: ["rounds"], message: "Round count does not match phase." });
      }
    }
  });

type StoredSnapshot = z.infer<typeof snapshotSchema>;

export function serializeClassicSnapshot(state: ClassicSessionState): string | null {
  if (state.phase === "idle") return null;
  const { feedback, ...snapshot } = state;
  void feedback;
  return JSON.stringify(snapshot);
}

export function restoreClassicSnapshot(
  raw: string,
  nowMs: number,
  words: readonly WordEntry[],
): ClassicSessionState | null {
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(raw) as unknown);
    if (!parsed.success) return null;
    const snapshot: StoredSnapshot = parsed.data;
    const catalog = new Map(words.map((word) => [word.id, word]));
    const validIndices = (wordId: string, indices: readonly number[]) => {
      const word = catalog.get(wordId);
      if (!word || new Set(indices).size !== indices.length) return false;
      const length = Array.from(word.answerDisplay).length;
      return indices.every((index) => index >= 0 && index < length);
    };
    if (
      snapshot.wordIds.some((id) => catalog.get(id)?.language !== snapshot.locale) ||
      (snapshot.currentRound !== null &&
        (snapshot.currentRound.wordId !== snapshot.wordIds[snapshot.currentRoundIndex] ||
          !validIndices(snapshot.currentRound.wordId, snapshot.currentRound.revealedIndices))) ||
      snapshot.rounds.some(
        (round, index) =>
          round.roundNumber !== index + 1 ||
          round.wordId !== snapshot.wordIds[index] ||
          !validIndices(round.wordId, round.revealedIndices),
      )
    ) {
      return null;
    }
    const restored: ClassicSessionState = { ...snapshot, feedback: null };
    return restored.phase === "active"
      ? transitionClassic(restored, { type: "TICK", nowMs }, words)
      : { ...restored, clockNowMs: nowMs };
  } catch {
    return null;
  }
}

export interface ClassicStatistics {
  totalScore: number;
  correctRounds: number;
  failedRounds: number;
  timedOutRounds: number;
  averageResponseMs: number;
  totalRevealedLetters: number;
  freezeUsed: boolean;
  riskAttempts: number;
  riskCorrect: number;
  bestCombo: number;
}

export function calculateClassicStatistics(state: ClassicSessionState): ClassicStatistics {
  const rounds = state.rounds;
  return {
    totalScore: state.score,
    correctRounds: rounds.filter((round) => round.outcome === "correct").length,
    failedRounds: rounds.filter((round) => round.outcome === "risk_failed").length,
    timedOutRounds: rounds.filter((round) => round.outcome === "timed_out").length,
    averageResponseMs:
      rounds.length === 0
        ? 0
        : Math.round(rounds.reduce((total, round) => total + round.responseMs, 0) / rounds.length),
    totalRevealedLetters: rounds.reduce((total, round) => total + round.revealedIndices.length, 0),
    freezeUsed: state.freezeUsed,
    riskAttempts: rounds.filter((round) => round.riskActivated).length,
    riskCorrect: rounds.filter((round) => round.riskCorrect).length,
    bestCombo: state.bestCombo,
  };
}
