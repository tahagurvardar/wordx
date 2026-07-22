import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "@/config/game";
import { developmentWords } from "@/content/fixtures";
import {
  calculateQuickRushStatistics,
  createIdleQuickRushState,
  getQuickRushRemainingSeconds,
  restoreQuickRushSnapshot,
  serializeQuickRushSnapshot,
  transitionQuickRush,
  type QuickRushAction,
  type QuickRushState,
} from "@/domain/quick-rush";
import { calculateQuickRushCorrectScore } from "@/domain/quick-rush-scoring";

const dispatch = (state: QuickRushState, action: QuickRushAction) =>
  transitionQuickRush(state, action, developmentWords);

const start = (locale: "tr" | "en" = "en", seed = "rush-test") =>
  dispatch(createIdleQuickRushState(locale), {
    type: "START",
    locale,
    seed,
    nowMs: 1_000,
    transitionMilliseconds: 0,
  });

const answerFor = (state: QuickRushState): string => {
  const word = developmentWords.find((entry) => entry.id === state.currentWord?.wordId);
  if (!word) throw new Error("Missing fixture answer in test setup.");
  return word.answerDisplay;
};

const advance = (state: QuickRushState, nowMs: number) =>
  dispatch(state, { type: "TICK", nowMs });

describe("Quick Rush state machine", () => {
  it("rejects guesses and skips outside an active word", () => {
    const idle = createIdleQuickRushState("en");
    expect(dispatch(idle, { type: "SUBMIT_GUESS", guess: "light", nowMs: 0 })).toBe(idle);
    expect(dispatch(idle, { type: "SKIP", nowMs: 0 })).toBe(idle);
  });

  it("starts a deterministic locale-specific session", () => {
    const first = start("tr", "same-seed");
    const again = start("tr", "same-seed");
    const replay = dispatch(first, { type: "SUBMIT_GUESS", guess: answerFor(first), nowMs: 2_000 });
    expect(first.wordIds).toEqual(again.wordIds);
    expect(new Set(first.wordIds).size).toBe(first.wordIds.length);
    const completed = { ...replay, phase: "completed" as const };
    expect(
      dispatch(completed, { type: "START", locale: "tr", seed: "same-seed", nowMs: 9_000 }).wordIds,
    ).toEqual(first.wordIds);
  });

  it("scores a correct answer and advances atomically after transition", () => {
    const active = start();
    const resolved = dispatch(active, {
      type: "SUBMIT_GUESS",
      guess: answerFor(active),
      nowMs: 2_000,
    });
    expect(resolved.phase).toBe("transitioning");
    expect(resolved.results[0].outcome).toBe("correct");
    expect(resolved.score).toBeGreaterThan(0);
    const next = advance(resolved, 2_000);
    expect(next.phase).toBe("active");
    expect(next.currentWordIndex).toBe(1);
    expect(next.currentWord?.wordId).not.toBe(active.currentWord?.wordId);
  });

  it("keeps a valid incorrect guess active and applies only the configured time penalty", () => {
    const active = start();
    const wrong = dispatch(active, { type: "SUBMIT_GUESS", guess: "wrong", nowMs: 2_000 });
    expect(wrong.phase).toBe("active");
    expect(wrong.deadlineMs).toBe(active.deadlineMs - GAME_CONFIG.quickRush.incorrectTimePenaltySeconds * 1_000);
    expect(wrong.score).toBe(0);
    expect(wrong.incorrectAttempts).toBe(1);
  });

  it("does not penalize invalid input", () => {
    const active = start();
    const invalid = dispatch(active, { type: "SUBMIT_GUESS", guess: "two words", nowMs: 2_000 });
    expect(invalid.deadlineMs).toBe(active.deadlineMs);
    expect(invalid.incorrectAttempts).toBe(0);
    expect(invalid.feedback).toMatchObject({ kind: "invalid", reason: "internal-space" });
  });

  it("skips once, records its bounded penalty, and advances", () => {
    const active = start();
    const skipped = dispatch(active, { type: "SKIP", nowMs: 2_000 });
    expect(skipped.phase).toBe("transitioning");
    expect(skipped.results[0]).toMatchObject({
      outcome: "skipped",
      penaltySeconds: GAME_CONFIG.quickRush.skipTimePenaltySeconds,
    });
    expect(skipped.deadlineMs).toBe(active.deadlineMs - GAME_CONFIG.quickRush.skipTimePenaltySeconds * 1_000);
    const next = advance(skipped, 2_000);
    expect(next.currentWordIndex).toBe(1);
  });

  it("rejects duplicate submit and skip events during transition", () => {
    const active = start();
    const resolved = dispatch(active, { type: "SKIP", nowMs: 2_000 });
    expect(dispatch(resolved, { type: "SKIP", nowMs: 2_000 })).toBe(resolved);
    expect(dispatch(resolved, { type: "SUBMIT_GUESS", guess: answerFor(active), nowMs: 2_000 })).toBe(resolved);
  });

  it("completes exactly once when the shared deadline expires", () => {
    const active = start();
    const completed = dispatch(active, { type: "TICK", nowMs: active.deadlineMs });
    expect(completed.phase).toBe("completed");
    expect(completed.completionReason).toBe("timer_expired");
    expect(completed.results.at(-1)?.outcome).toBe("timed_out");
    expect(getQuickRushRemainingSeconds(completed, completed.clockNowMs)).toBe(0);
    expect(dispatch(completed, { type: "TICK", nowMs: completed.deadlineMs + 1_000 })).toBe(completed);
  });

  it("completes with pool exhaustion without recycling words", () => {
    let state = start();
    const seen = new Set<string>();
    for (let index = 0; index < state.wordIds.length; index += 1) {
      seen.add(state.currentWord!.wordId);
      state = dispatch(state, { type: "SUBMIT_GUESS", guess: answerFor(state), nowMs: 2_000 + index });
      state = advance(state, 2_000 + index);
    }
    expect(state.phase).toBe("completed");
    expect(state.completionReason).toBe("pool_completed");
    expect(state.results).toHaveLength(12);
    expect(seen.size).toBe(12);
  });

  it("never creates negative scores or unbounded correct awards", () => {
    const breakdown = calculateQuickRushCorrectScore(100, "hard", -5_000);
    expect(breakdown.total).toBeLessThanOrEqual(GAME_CONFIG.quickRush.correctScoreCap);
    expect(Object.values(breakdown).every((value) => Number.isInteger(value) && value >= 0)).toBe(true);
    const active = start();
    const wrong = dispatch(active, { type: "SUBMIT_GUESS", guess: "wrong", nowMs: 2_000 });
    expect(wrong.score).toBeGreaterThanOrEqual(0);
  });

  it("derives accurate summary statistics and documented submission accuracy", () => {
    let state = start();
    state = dispatch(state, { type: "SUBMIT_GUESS", guess: "wrong", nowMs: 1_500 });
    state = dispatch(state, { type: "SUBMIT_GUESS", guess: answerFor(state), nowMs: 2_000 });
    state = advance(state, 2_000);
    state = dispatch(state, { type: "SKIP", nowMs: 2_600 });
    state = advance(state, 2_600);
    state = dispatch(state, { type: "SUBMIT_GUESS", guess: answerFor(state), nowMs: 3_100 });
    const stats = calculateQuickRushStatistics(state);
    expect(stats).toMatchObject({
      totalScore: state.score,
      correctAnswers: 2,
      skippedWords: 1,
      incorrectAttempts: 1,
      accuracy: 2 / 3,
      averageCorrectMs: 750,
      fastestCorrectMs: 500,
      wordsAttempted: 3,
    });
  });

  it("keeps zero-attempt accuracy and response statistics safe", () => {
    const stats = calculateQuickRushStatistics(createIdleQuickRushState("en"));
    expect(stats.accuracy).toBe(0);
    expect(stats.averageCorrectMs).toBe(0);
    expect(stats.fastestCorrectMs).toBeNull();
  });

  it("validates recovery, separates its mode, and expires stale sessions", () => {
    const active = start();
    const raw = serializeQuickRushSnapshot(active)!;
    expect(raw).toContain('"mode":"quick-rush"');
    expect(raw).not.toContain("answerDisplay");
    const restored = restoreQuickRushSnapshot(raw, active.deadlineMs, developmentWords);
    expect(restored?.phase).toBe("completed");
    expect(restored?.completionReason).toBe("timer_expired");
    expect(restoreQuickRushSnapshot("{broken", 2_000, developmentWords)).toBeNull();
    expect(restoreQuickRushSnapshot(JSON.stringify({ version: 1, mode: "classic" }), 2_000, developmentWords)).toBeNull();
  });
});
