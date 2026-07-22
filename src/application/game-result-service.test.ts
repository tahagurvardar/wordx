import { describe, expect, it } from "vitest";
import { developmentWords } from "@/content/fixtures";
import { createIdleClassicState, serializeClassicSnapshot, transitionClassic, type ClassicSessionState } from "@/domain/classic";
import { ResultValidationError, verifyClassicCompletion } from "@/application/game-result-service";

const dispatch = (state: ClassicSessionState, action: Parameters<typeof transitionClassic>[1]) => transitionClassic(state, action, developmentWords);

function completedClassic() {
  let state = dispatch(createIdleClassicState("en"), { type: "START", locale: "en", seed: "server-validation", nowMs: 1_000 });
  for (let round = 0; round < 10; round += 1) {
    const answer = developmentWords.find((word) => word.id === state.currentRound?.wordId)!.answerDisplay;
    state = dispatch(state, { type: "SUBMIT_GUESS", guess: answer, nowMs: 2_000 + round * 100 });
    state = dispatch(state, { type: "ADVANCE", nowMs: 2_010 + round * 100 });
    if (round < 9) state = dispatch(state, { type: "BEGIN_ROUND", nowMs: 2_020 + round * 100 });
  }
  return state;
}

describe("server result validation", () => {
  it("recomputes scores and rejects a client-inflated total", () => {
    const state = completedClassic();
    const valid = { idempotencyKey: "c967ed4c-8b21-4d64-899d-ea7211f478d4", snapshot: serializeClassicSnapshot(state)! };
    expect(verifyClassicCompletion(valid).state.score).toBe(state.score);
    const tampered = JSON.parse(valid.snapshot) as Record<string, unknown>;
    tampered.score = 9_999_999;
    expect(() => verifyClassicCompletion({ ...valid, snapshot: JSON.stringify(tampered) })).toThrow(ResultValidationError);
  });
});
