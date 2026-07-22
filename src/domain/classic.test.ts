import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "@/config/game";
import { developmentWords } from "@/content/fixtures";
import {
  calculateClassicStatistics,
  createIdleClassicState,
  getFreezeRemainingMilliseconds,
  getRemainingSeconds,
  restoreClassicSnapshot,
  serializeClassicSnapshot,
  transitionClassic,
  type ClassicSessionState,
} from "@/domain/classic";

const start = (locale: "tr" | "en" = "en", seed = "classic-test") =>
  transitionClassic(
    createIdleClassicState(locale),
    { type: "START", seed, locale, nowMs: 1_000 },
    developmentWords,
  );

const answerFor = (state: ClassicSessionState): string => {
  const id = state.currentRound?.wordId;
  const answer = developmentWords.find((word) => word.id === id)?.answerDisplay;
  if (!answer) throw new Error("Missing fixture answer in test setup.");
  return answer;
};

const dispatch = (state: ClassicSessionState, action: Parameters<typeof transitionClassic>[1]) =>
  transitionClassic(state, action, developmentWords);

describe("Classic state machine", () => {
  it("rejects actions that are invalid for the current phase", () => {
    const idle = createIdleClassicState("en");
    expect(dispatch(idle, { type: "REVEAL", nowMs: 0 })).toBe(idle);

    const active = start();
    expect(dispatch(active, { type: "ADVANCE", nowMs: 2_000 })).toBe(active);
  });

  it("keeps a normal incorrect guess active and records its bounded penalty", () => {
    const result = dispatch(start(), { type: "SUBMIT_GUESS", guess: "wrong", nowMs: 2_000 });
    expect(result.phase).toBe("active");
    expect(result.currentRound?.incorrectGuesses).toBe(1);
    expect(result.feedback).toMatchObject({ kind: "incorrect" });
    expect(result.score).toBe(0);
  });

  it("reveals only deterministic, unrevealed in-range indices", () => {
    let state = start("tr");
    const answerLength = Array.from(answerFor(state)).length;
    for (let count = 0; count < answerLength; count += 1) {
      state = dispatch(state, { type: "REVEAL", nowMs: 2_000 + count });
    }
    expect(new Set(state.currentRound?.revealedIndices).size).toBe(answerLength);
    expect(state.currentRound?.revealedIndices.every((index) => index >= 0 && index < answerLength)).toBe(true);
    expect(dispatch(state, { type: "REVEAL", nowMs: state.clockNowMs })).toBe(state);
  });

  it("allows Freeze once and adds exactly five seconds without stacking", () => {
    const active = start();
    const originalDeadline = active.currentRound!.deadlineMs;
    const frozen = dispatch(active, { type: "FREEZE", nowMs: 2_000 });
    expect(frozen.currentRound?.deadlineMs).toBe(originalDeadline + 5_000);
    expect(getFreezeRemainingMilliseconds(frozen, 2_000)).toBe(5_000);
    expect(getRemainingSeconds(frozen, 6_999)).toBe(GAME_CONFIG.classic.roundSeconds - 1);
    expect(dispatch(frozen, { type: "FREEZE", nowMs: frozen.clockNowMs })).toBe(frozen);
  });

  it("locks Reveal after Risk activation", () => {
    const risk = dispatch(start(), { type: "ACTIVATE_RISK", nowMs: 2_000 });
    expect(risk.currentRound?.riskActivated).toBe(true);
    expect(dispatch(risk, { type: "REVEAL", nowMs: risk.clockNowMs })).toBe(risk);
  });

  it("multiplies a correct Risk Answer", () => {
    const active = start();
    const risk = dispatch(active, { type: "ACTIVATE_RISK", nowMs: 2_000 });
    const resolved = dispatch(risk, {
      type: "SUBMIT_GUESS",
      guess: answerFor(risk),
      nowMs: 3_000,
    });
    expect(resolved.phase).toBe("resolved");
    expect(resolved.rounds[0].riskCorrect).toBe(true);
    expect(resolved.rounds[0].score.riskMultiplier).toBe(GAME_CONFIG.scoring.riskMultiplier);
  });

  it("ends a failed Risk Answer immediately", () => {
    const risk = dispatch(start(), { type: "ACTIVATE_RISK", nowMs: 2_000 });
    const failed = dispatch(risk, { type: "SUBMIT_GUESS", guess: "wrong", nowMs: 3_000 });
    expect(failed.phase).toBe("resolved");
    expect(failed.rounds[0].outcome).toBe("risk_failed");
    expect(failed.rounds[0].score.total).toBe(0);
    expect(dispatch(failed, { type: "SUBMIT_GUESS", guess: answerFor(risk), nowMs: 3_001 })).toBe(failed);
  });

  it("resolves automatically when the deadline expires", () => {
    const active = start();
    const expired = dispatch(active, { type: "TICK", nowMs: active.currentRound!.deadlineMs });
    expect(expired.phase).toBe("resolved");
    expect(expired.rounds[0].outcome).toBe("timed_out");
    expect(getRemainingSeconds(expired, expired.clockNowMs)).toBe(0);
  });

  it("increases and caps combo on correct rounds, then resets it on failure", () => {
    let state = start();
    for (let round = 0; round < 6; round += 1) {
      state = dispatch(state, { type: "SUBMIT_GUESS", guess: answerFor(state), nowMs: 2_000 + round * 100 });
      if (round < 5) {
        state = dispatch(state, { type: "ADVANCE", nowMs: 2_010 + round * 100 });
        state = dispatch(state, { type: "BEGIN_ROUND", nowMs: 2_020 + round * 100 });
      }
    }
    expect(state.combo).toBe(GAME_CONFIG.scoring.comboStreakCap);
    state = dispatch(state, { type: "ADVANCE", nowMs: 4_000 });
    state = dispatch(state, { type: "BEGIN_ROUND", nowMs: 4_001 });
    state = dispatch(state, { type: "ACTIVATE_RISK", nowMs: 4_002 });
    state = dispatch(state, { type: "SUBMIT_GUESS", guess: "wrong", nowMs: 4_003 });
    expect(state.combo).toBe(0);
  });

  it("completes after exactly ten rounds", () => {
    let state = start();
    for (let round = 0; round < GAME_CONFIG.classic.rounds; round += 1) {
      state = dispatch(state, { type: "SUBMIT_GUESS", guess: answerFor(state), nowMs: 2_000 + round * 100 });
      state = dispatch(state, { type: "ADVANCE", nowMs: 2_010 + round * 100 });
      if (round < GAME_CONFIG.classic.rounds - 1) {
        expect(state.phase).toBe("intermission");
        state = dispatch(state, { type: "BEGIN_ROUND", nowMs: 2_020 + round * 100 });
      }
    }
    expect(state.phase).toBe("completed");
    expect(state.rounds).toHaveLength(10);
  });

  it("keeps every score component and the session total non-negative", () => {
    let state = start();
    for (let count = 0; count < 20; count += 1) {
      state = dispatch(state, { type: "SUBMIT_GUESS", guess: "wrong", nowMs: 2_000 + count });
    }
    state = dispatch(state, { type: "SUBMIT_GUESS", guess: answerFor(state), nowMs: 3_000 });
    expect(state.score).toBeGreaterThanOrEqual(0);
    expect(Object.values(state.rounds[0].score).every((value) => value >= 0)).toBe(true);
  });

  it("derives accurate completed statistics", () => {
    let state = start();
    state = dispatch(state, { type: "REVEAL", nowMs: 1_100 });
    state = dispatch(state, { type: "FREEZE", nowMs: 1_200 });
    state = dispatch(state, { type: "ACTIVATE_RISK", nowMs: 1_300 });
    state = dispatch(state, { type: "SUBMIT_GUESS", guess: answerFor(state), nowMs: 2_300 });
    state = dispatch(state, { type: "ADVANCE", nowMs: 2_400 });
    state = dispatch(state, { type: "BEGIN_ROUND", nowMs: 2_500 });
    state = dispatch(state, { type: "ACTIVATE_RISK", nowMs: 2_600 });
    state = dispatch(state, { type: "SUBMIT_GUESS", guess: "wrong", nowMs: 3_000 });

    expect(calculateClassicStatistics(state)).toMatchObject({
      totalScore: state.score,
      correctRounds: 1,
      failedRounds: 1,
      timedOutRounds: 0,
      totalRevealedLetters: 1,
      freezeUsed: true,
      riskAttempts: 2,
      riskCorrect: 1,
      bestCombo: 1,
    });
  });

  it("validates recovery and expires stale active snapshots", () => {
    const active = start();
    const raw = serializeClassicSnapshot(active);
    expect(raw).not.toContain("answerDisplay");
    const restored = restoreClassicSnapshot(raw!, active.currentRound!.deadlineMs, developmentWords);
    expect(restored?.phase).toBe("resolved");
    expect(restored?.rounds[0].outcome).toBe("timed_out");
    expect(restoreClassicSnapshot("{broken", 2_000, developmentWords)).toBeNull();
    expect(restoreClassicSnapshot(JSON.stringify({ version: 999 }), 2_000, developmentWords)).toBeNull();
  });

  it("restores completed summaries and rejects out-of-range revealed indices", () => {
    let completed = start();
    for (let round = 0; round < GAME_CONFIG.classic.rounds; round += 1) {
      completed = dispatch(completed, { type: "SUBMIT_GUESS", guess: answerFor(completed), nowMs: 2_000 + round * 100 });
      completed = dispatch(completed, { type: "ADVANCE", nowMs: 2_010 + round * 100 });
      if (round < GAME_CONFIG.classic.rounds - 1) {
        completed = dispatch(completed, { type: "BEGIN_ROUND", nowMs: 2_020 + round * 100 });
      }
    }
    expect(restoreClassicSnapshot(serializeClassicSnapshot(completed)!, 9_000, developmentWords)?.phase).toBe("completed");

    const active = start();
    const snapshot = JSON.parse(serializeClassicSnapshot(active)!) as {
      currentRound: { revealedIndices: number[] };
    };
    snapshot.currentRound.revealedIndices = [999];
    expect(restoreClassicSnapshot(JSON.stringify(snapshot), 2_000, developmentWords)).toBeNull();
  });
});
