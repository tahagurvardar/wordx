import { describe, expect, it } from "vitest";
import { developmentWords } from "@/content/fixtures";
import {
  removeDuplicateAnswers,
  selectClassicWordsFromSeed,
  selectQuickRushWordsFromSeed,
  selectDeterministicReveal,
  selectWordsFromSeed,
} from "@/domain/selection";

describe("deterministic selection", () => {
  it("selects the same distinct words for the same seed", () => {
    const first = selectWordsFromSeed(developmentWords, 10, "session-42");
    const second = selectWordsFromSeed(developmentWords, 10, "session-42");
    expect(first.map(({ id }) => id)).toEqual(second.map(({ id }) => id));
    expect(new Set(first.map(({ answerNormalized }) => answerNormalized)).size).toBe(10);
  });

  it("excludes words already used in the session", () => {
    const usedId = developmentWords[0].id;
    const selected = selectWordsFromSeed(developmentWords, 24, "session-42", new Set([usedId]));
    expect(selected.some(({ id }) => id === usedId)).toBe(false);
  });

  it("prevents duplicate normalized answers", () => {
    const duplicate = { ...developmentWords[0], id: "duplicate-id" };
    const deduplicated = removeDuplicateAnswers([developmentWords[0], duplicate]);
    expect(deduplicated).toHaveLength(1);
  });

  it("reveals deterministically without repeating a revealed index", () => {
    const first = selectDeterministicReveal("bilgisayar", [], "round-seed");
    const again = selectDeterministicReveal("bilgisayar", [], "round-seed");
    expect(first).toBe(again);
    expect(first).not.toBeNull();

    const next = selectDeterministicReveal("bilgisayar", [first!], "round-seed");
    expect(next).not.toBe(first);
  });

  it("returns null when all letters are visible", () => {
    expect(selectDeterministicReveal("word", [0, 1, 2, 3], "seed")).toBeNull();
  });

  it("builds a stable, varied ten-round Classic curve per locale", () => {
    const first = selectClassicWordsFromSeed(developmentWords, "tr", "classic-42");
    const second = selectClassicWordsFromSeed(developmentWords, "tr", "classic-42");
    const different = selectClassicWordsFromSeed(developmentWords, "tr", "classic-43");

    expect(first).toHaveLength(10);
    expect(first.map(({ id }) => id)).toEqual(second.map(({ id }) => id));
    expect(first.map(({ id }) => id)).not.toEqual(different.map(({ id }) => id));
    expect(new Set(first.map(({ answerNormalized }) => answerNormalized)).size).toBe(10);
    expect(new Set(first.map(({ answerDisplay }) => Array.from(answerDisplay).length)).size).toBeGreaterThan(2);
    expect(first.map(({ difficulty }) => difficulty)).toEqual([
      "easy", "medium", "easy", "medium", "hard",
      "medium", "easy", "hard", "medium", "hard",
    ]);
  });

  it("builds a deterministic, non-repeating Quick Rush pool", () => {
    const first = selectQuickRushWordsFromSeed(developmentWords, "en", "rush-42");
    const again = selectQuickRushWordsFromSeed(developmentWords, "en", "rush-42");
    const different = selectQuickRushWordsFromSeed(developmentWords, "en", "rush-43");
    expect(first).toHaveLength(12);
    expect(first.map(({ id }) => id)).toEqual(again.map(({ id }) => id));
    expect(first.map(({ id }) => id)).not.toEqual(different.map(({ id }) => id));
    expect(new Set(first.map(({ answerNormalized }) => answerNormalized)).size).toBe(12);
    expect(new Set(first.map(({ difficulty }) => difficulty)).size).toBe(3);
    expect(new Set(first.map(({ answerDisplay }) => Array.from(answerDisplay).length)).size).toBeGreaterThan(2);
  });
});
