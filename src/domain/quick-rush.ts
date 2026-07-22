import { z } from "zod";
import { GAME_CONFIG } from "@/config/game";
import { validateAnswer } from "@/domain/normalization";
import {
  calculateQuickRushCorrectScore,
  type QuickRushScoreBreakdown,
} from "@/domain/quick-rush-scoring";
import { selectQuickRushWordsFromSeed } from "@/domain/selection";
import type { SupportedLocale, WordEntry } from "@/domain/types";

export const QUICK_RUSH_SNAPSHOT_VERSION = 1 as const;

export type QuickRushPhase = "idle" | "active" | "transitioning" | "completed";
export type QuickRushOutcome = "correct" | "skipped" | "timed_out";
export type QuickRushCompletionReason = "timer_expired" | "pool_completed";

export type QuickRushFeedback =
  | { kind: "invalid"; reason: "empty" | "internal-space" | "invalid-character" }
  | { kind: "incorrect"; penaltySeconds: number }
  | { kind: "correct"; points: number }
  | { kind: "skipped"; penaltySeconds: number };

export interface QuickRushWordProgress {
  wordId: string;
  startedAtMs: number;
  incorrectAttempts: number;
}

export interface QuickRushWordResult {
  sequence: number;
  wordId: string;
  outcome: QuickRushOutcome;
  incorrectAttempts: number;
  responseMs: number;
  penaltySeconds: number;
  score: QuickRushScoreBreakdown;
}

export interface QuickRushState {
  version: typeof QUICK_RUSH_SNAPSHOT_VERSION;
  mode: "quick-rush";
  phase: QuickRushPhase;
  locale: SupportedLocale;
  seed: string;
  sessionSeconds: number;
  transitionMilliseconds: number;
  wordIds: readonly string[];
  currentWordIndex: number;
  currentWord: QuickRushWordProgress | null;
  transitionUntilMs: number | null;
  startedAtMs: number;
  deadlineMs: number;
  completedAtMs: number | null;
  completionReason: QuickRushCompletionReason | null;
  score: number;
  incorrectAttempts: number;
  results: readonly QuickRushWordResult[];
  clockNowMs: number;
  feedback: QuickRushFeedback | null;
}

export type QuickRushAction =
  | {
      type: "START";
      locale: SupportedLocale;
      seed: string;
      nowMs: number;
      sessionSeconds?: number;
      transitionMilliseconds?: number;
    }
  | { type: "RESTORE"; state: QuickRushState }
  | { type: "TICK"; nowMs: number }
  | { type: "SUBMIT_GUESS"; guess: string; nowMs: number }
  | { type: "SKIP"; nowMs: number }
  | { type: "RETURN" };

const zeroScore = (): QuickRushScoreBreakdown => ({ base: 0, speedBonus: 0, total: 0 });

export function createIdleQuickRushState(locale: SupportedLocale): QuickRushState {
  return {
    version: QUICK_RUSH_SNAPSHOT_VERSION,
    mode: "quick-rush",
    phase: "idle",
    locale,
    seed: "",
    sessionSeconds: GAME_CONFIG.quickRush.sessionSeconds,
    transitionMilliseconds: GAME_CONFIG.quickRush.transitionMilliseconds,
    wordIds: [],
    currentWordIndex: 0,
    currentWord: null,
    transitionUntilMs: null,
    startedAtMs: 0,
    deadlineMs: 0,
    completedAtMs: null,
    completionReason: null,
    score: 0,
    incorrectAttempts: 0,
    results: [],
    clockNowMs: 0,
    feedback: null,
  };
}

function positiveInteger(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.floor(value));
}

function nonnegativeInteger(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

function startWord(state: QuickRushState, nowMs: number): QuickRushWordProgress | null {
  const wordId = state.wordIds[state.currentWordIndex];
  return wordId
    ? { wordId, startedAtMs: nowMs, incorrectAttempts: 0 }
    : null;
}

function wordFor(state: QuickRushState, words: readonly WordEntry[]): WordEntry | null {
  return words.find((word) => word.id === state.currentWord?.wordId) ?? null;
}

export function getQuickRushRemainingMilliseconds(state: QuickRushState, nowMs: number): number {
  if (state.phase === "idle" || state.phase === "completed") return 0;
  return Math.max(0, state.deadlineMs - nowMs);
}

export function getQuickRushRemainingSeconds(state: QuickRushState, nowMs: number): number {
  return Math.max(0, Math.ceil(getQuickRushRemainingMilliseconds(state, nowMs) / 1_000));
}

function timedOutResult(state: QuickRushState, nowMs: number): QuickRushWordResult | null {
  if (state.phase !== "active" || !state.currentWord) return null;
  return {
    sequence: state.results.length + 1,
    wordId: state.currentWord.wordId,
    outcome: "timed_out",
    incorrectAttempts: state.currentWord.incorrectAttempts,
    responseMs: Math.max(0, Math.floor(nowMs - state.currentWord.startedAtMs)),
    penaltySeconds: 0,
    score: zeroScore(),
  };
}

function complete(
  state: QuickRushState,
  nowMs: number,
  reason: QuickRushCompletionReason,
): QuickRushState {
  if (state.phase === "completed") return state;
  const timeout = reason === "timer_expired" ? timedOutResult(state, nowMs) : null;
  return {
    ...state,
    phase: "completed",
    currentWord: null,
    transitionUntilMs: null,
    completedAtMs: nowMs,
    completionReason: reason,
    results: timeout ? [...state.results, timeout] : state.results,
    clockNowMs: nowMs,
    feedback: null,
  };
}

function advanceOrComplete(state: QuickRushState, nowMs: number): QuickRushState {
  if (state.phase !== "transitioning") return state;
  if (state.currentWordIndex >= state.wordIds.length - 1) {
    return complete(state, nowMs, "pool_completed");
  }
  const advanced = { ...state, currentWordIndex: state.currentWordIndex + 1 };
  return {
    ...advanced,
    phase: "active",
    currentWord: startWord(advanced, nowMs),
    transitionUntilMs: null,
    clockNowMs: nowMs,
    feedback: null,
  };
}

function tick(state: QuickRushState, nowMs: number): QuickRushState {
  if (state.phase !== "active" && state.phase !== "transitioning") return state;
  const poolResolved = state.results.length >= state.wordIds.length;
  if (
    state.phase === "transitioning" &&
    poolResolved &&
    (nowMs >= (state.transitionUntilMs ?? nowMs) || nowMs >= state.deadlineMs)
  ) {
    return complete(state, nowMs, "pool_completed");
  }
  if (nowMs >= state.deadlineMs) return complete(state, nowMs, "timer_expired");
  if (state.phase === "transitioning" && nowMs >= (state.transitionUntilMs ?? nowMs)) {
    return advanceOrComplete(state, nowMs);
  }
  return state.clockNowMs === nowMs ? state : { ...state, clockNowMs: nowMs };
}

function resolveWord(
  state: QuickRushState,
  words: readonly WordEntry[],
  nowMs: number,
  outcome: "correct" | "skipped",
): QuickRushState {
  if (state.phase !== "active" || !state.currentWord) return state;
  const word = wordFor(state, words);
  if (!word) return state;
  const responseMs = Math.max(0, Math.floor(nowMs - state.currentWord.startedAtMs));
  const score = outcome === "correct"
    ? calculateQuickRushCorrectScore(Array.from(word.answerDisplay).length, word.difficulty, responseMs)
    : zeroScore();
  const penaltySeconds = outcome === "skipped" ? GAME_CONFIG.quickRush.skipTimePenaltySeconds : 0;
  const result: QuickRushWordResult = {
    sequence: state.results.length + 1,
    wordId: word.id,
    outcome,
    incorrectAttempts: state.currentWord.incorrectAttempts,
    responseMs,
    penaltySeconds,
    score,
  };
  const transitioned: QuickRushState = {
    ...state,
    phase: "transitioning",
    deadlineMs: Math.max(nowMs, state.deadlineMs - penaltySeconds * 1_000),
    transitionUntilMs: nowMs + state.transitionMilliseconds,
    score: Math.max(0, state.score + score.total),
    results: [...state.results, result],
    clockNowMs: nowMs,
    feedback:
      outcome === "correct"
        ? { kind: "correct", points: score.total }
        : { kind: "skipped", penaltySeconds },
  };
  return transitioned.deadlineMs <= nowMs
    ? complete(transitioned, nowMs, "timer_expired")
    : transitioned;
}

export function transitionQuickRush(
  state: QuickRushState,
  action: QuickRushAction,
  words: readonly WordEntry[],
): QuickRushState {
  if (action.type === "RESTORE") return action.state;
  if (action.type === "RETURN") {
    return state.phase === "completed" ? createIdleQuickRushState(state.locale) : state;
  }
  if (action.type === "START") {
    if (state.phase !== "idle" && state.phase !== "completed") return state;
    const selected = selectQuickRushWordsFromSeed(words, action.locale, action.seed);
    const started: QuickRushState = {
      ...createIdleQuickRushState(action.locale),
      phase: selected.length > 0 ? "active" : "completed",
      seed: action.seed,
      sessionSeconds: positiveInteger(
        action.sessionSeconds ?? GAME_CONFIG.quickRush.sessionSeconds,
        GAME_CONFIG.quickRush.sessionSeconds,
      ),
      transitionMilliseconds: nonnegativeInteger(
        action.transitionMilliseconds ?? GAME_CONFIG.quickRush.transitionMilliseconds,
        GAME_CONFIG.quickRush.transitionMilliseconds,
      ),
      wordIds: selected.map((word) => word.id),
      startedAtMs: action.nowMs,
      deadlineMs:
        action.nowMs +
        positiveInteger(
          action.sessionSeconds ?? GAME_CONFIG.quickRush.sessionSeconds,
          GAME_CONFIG.quickRush.sessionSeconds,
        ) * 1_000,
      completedAtMs: selected.length > 0 ? null : action.nowMs,
      completionReason: selected.length > 0 ? null : "pool_completed",
      clockNowMs: action.nowMs,
    };
    return { ...started, currentWord: startWord(started, action.nowMs) };
  }

  if (
    (action.type === "SUBMIT_GUESS" || action.type === "SKIP") &&
    state.phase !== "active"
  ) {
    return state;
  }

  const current = tick(state, action.nowMs);
  if (action.type === "TICK" || current.phase !== "active" || !current.currentWord) {
    return current;
  }
  const word = wordFor(current, words);
  if (!word) return current;

  if (action.type === "SKIP") {
    return resolveWord(current, words, action.nowMs, "skipped");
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
      return resolveWord(current, words, action.nowMs, "correct");
    }
    const penaltySeconds = GAME_CONFIG.quickRush.incorrectTimePenaltySeconds;
    const penalized: QuickRushState = {
      ...current,
      deadlineMs: Math.max(action.nowMs, current.deadlineMs - penaltySeconds * 1_000),
      incorrectAttempts: current.incorrectAttempts + 1,
      currentWord: {
        ...current.currentWord,
        incorrectAttempts: current.currentWord.incorrectAttempts + 1,
      },
      feedback: { kind: "incorrect", penaltySeconds },
    };
    return penalized.deadlineMs <= action.nowMs
      ? complete(penalized, action.nowMs, "timer_expired")
      : penalized;
  }
  return current;
}

const scoreSchema = z.object({
  base: z.number().int().nonnegative(),
  speedBonus: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});

const progressSchema = z.object({
  wordId: z.string().min(1),
  startedAtMs: z.number().finite(),
  incorrectAttempts: z.number().int().nonnegative(),
});

const resultSchema = z.object({
  sequence: z.number().int().positive(),
  wordId: z.string().min(1),
  outcome: z.enum(["correct", "skipped", "timed_out"]),
  incorrectAttempts: z.number().int().nonnegative(),
  responseMs: z.number().int().nonnegative(),
  penaltySeconds: z.number().int().nonnegative(),
  score: scoreSchema,
});

const snapshotSchema = z
  .object({
    version: z.literal(QUICK_RUSH_SNAPSHOT_VERSION),
    mode: z.literal("quick-rush"),
    phase: z.enum(["active", "transitioning", "completed"]),
    locale: z.enum(["tr", "en"]),
    seed: z.string().min(1).max(160),
    sessionSeconds: z.number().int().positive().max(600),
    transitionMilliseconds: z.number().int().nonnegative().max(10_000),
    wordIds: z.array(z.string().min(1)).min(1),
    currentWordIndex: z.number().int().nonnegative(),
    currentWord: progressSchema.nullable(),
    transitionUntilMs: z.number().finite().nullable(),
    startedAtMs: z.number().finite(),
    deadlineMs: z.number().finite(),
    completedAtMs: z.number().finite().nullable(),
    completionReason: z.enum(["timer_expired", "pool_completed"]).nullable(),
    score: z.number().int().nonnegative(),
    incorrectAttempts: z.number().int().nonnegative(),
    results: z.array(resultSchema),
    clockNowMs: z.number().finite(),
  })
  .superRefine((snapshot, context) => {
    if (new Set(snapshot.wordIds).size !== snapshot.wordIds.length) {
      context.addIssue({ code: "custom", path: ["wordIds"], message: "Duplicate words." });
    }
    if (snapshot.currentWordIndex >= snapshot.wordIds.length) {
      context.addIssue({ code: "custom", path: ["currentWordIndex"], message: "Index out of range." });
    }
    if (snapshot.results.length > snapshot.wordIds.length) {
      context.addIssue({ code: "custom", path: ["results"], message: "Too many results." });
    }
    if (snapshot.phase === "completed" && snapshot.completionReason === null) {
      context.addIssue({ code: "custom", path: ["completionReason"], message: "Missing reason." });
    }
    if (snapshot.phase !== "completed" && snapshot.currentWord === null) {
      context.addIssue({ code: "custom", path: ["currentWord"], message: "Missing word." });
    }
  });

export function serializeQuickRushSnapshot(state: QuickRushState): string | null {
  if (state.phase === "idle") return null;
  const { feedback, ...snapshot } = state;
  void feedback;
  return JSON.stringify(snapshot);
}

export function restoreQuickRushSnapshot(
  raw: string,
  nowMs: number,
  words: readonly WordEntry[],
): QuickRushState | null {
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(raw) as unknown);
    if (!parsed.success) return null;
    const snapshot = parsed.data;
    const catalog = new Map(words.map((word) => [word.id, word]));
    if (
      snapshot.wordIds.some((id) => catalog.get(id)?.language !== snapshot.locale) ||
      snapshot.results.some(
        (result, index) =>
          result.sequence !== index + 1 || result.wordId !== snapshot.wordIds[index],
      ) ||
      (snapshot.currentWord !== null &&
        snapshot.currentWord.wordId !== snapshot.wordIds[snapshot.currentWordIndex])
    ) {
      return null;
    }
    const restored: QuickRushState = { ...snapshot, feedback: null };
    return restored.phase === "completed" ? { ...restored, clockNowMs: nowMs } : tick(restored, nowMs);
  } catch {
    return null;
  }
}

export interface QuickRushStatistics {
  totalScore: number;
  durationMs: number;
  completionReason: QuickRushCompletionReason | null;
  correctAnswers: number;
  skippedWords: number;
  incorrectAttempts: number;
  accuracy: number;
  averageCorrectMs: number;
  fastestCorrectMs: number | null;
  wordsAttempted: number;
}

export function calculateQuickRushStatistics(state: QuickRushState): QuickRushStatistics {
  const correct = state.results.filter((result) => result.outcome === "correct");
  const skipped = state.results.filter((result) => result.outcome === "skipped");
  const validSubmissions = correct.length + state.incorrectAttempts;
  return {
    totalScore: state.score,
    durationMs:
      state.completedAtMs === null
        ? 0
        : Math.max(0, Math.floor(state.completedAtMs - state.startedAtMs)),
    completionReason: state.completionReason,
    correctAnswers: correct.length,
    skippedWords: skipped.length,
    incorrectAttempts: state.incorrectAttempts,
    accuracy: validSubmissions === 0 ? 0 : correct.length / validSubmissions,
    averageCorrectMs:
      correct.length === 0
        ? 0
        : Math.round(correct.reduce((total, result) => total + result.responseMs, 0) / correct.length),
    fastestCorrectMs:
      correct.length === 0 ? null : Math.min(...correct.map((result) => result.responseMs)),
    wordsAttempted: state.results.length,
  };
}
