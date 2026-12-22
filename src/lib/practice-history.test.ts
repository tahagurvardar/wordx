import { beforeEach, describe, expect, it } from "vitest";
import { applyPreferences, parsePreferences, PREFERENCES_BOOT_SCRIPT } from "./preferences";
import {
  bestPracticeScore,
  clearPracticeData,
  PRACTICE_HISTORY_KEY,
  PRACTICE_HISTORY_LIMIT,
  readPracticeHistory,
  recordPractice,
  type PracticeRecord,
} from "./practice-history";

const record = (id: string, score: number, overrides: Partial<PracticeRecord> = {}): PracticeRecord => ({
  id, mode: "classic", locale: "en", score, correct: 5, total: 10, completedAt: "2026-12-21T10:00:00.000Z", ...overrides,
});

beforeEach(() => localStorage.clear());

describe("local practice history", () => {
  it("records each finished game once and compares against the previous best only", () => {
    expect(recordPractice(record("a", 900))).toEqual({ previousBest: null, saved: true });
    expect(recordPractice(record("b", 1200))).toEqual({ previousBest: 900, saved: true });
    expect(recordPractice(record("b", 1200))).toEqual({ previousBest: 900, saved: false });
    expect(recordPractice(record("c", 400))).toEqual({ previousBest: 1200, saved: true });
    expect(readPracticeHistory().map(({ id }) => id)).toEqual(["c", "b", "a"]);
  });

  it("keeps bests separate per mode and language", () => {
    recordPractice(record("tr", 2000, { locale: "tr" }));
    recordPractice(record("rush", 3000, { mode: "rush" }));
    const history = readPracticeHistory();
    expect(bestPracticeScore(history, "classic", "en")).toBeNull();
    expect(bestPracticeScore(history, "classic", "tr")).toBe(2000);
    expect(bestPracticeScore(history, "rush", "en")).toBe(3000);
  });

  it("is bounded, rejects tampered storage and clears together with the local Daily streak", () => {
    for (let i = 0; i < PRACTICE_HISTORY_LIMIT + 5; i++) recordPractice(record(`r${i}`, i));
    expect(readPracticeHistory()).toHaveLength(PRACTICE_HISTORY_LIMIT);
    localStorage.setItem(PRACTICE_HISTORY_KEY, JSON.stringify({ schemaVersion: 1, records: [{ ...record("x", 1), score: -5 }] }));
    expect(readPracticeHistory()).toEqual([]);
    localStorage.setItem("wordx:daily-progress:v1:tr", "{}");
    localStorage.setItem("wordx:preferences:v1", "{}");
    clearPracticeData();
    expect(localStorage.getItem(PRACTICE_HISTORY_KEY)).toBeNull();
    expect(localStorage.getItem("wordx:daily-progress:v1:tr")).toBeNull();
    expect(localStorage.getItem("wordx:preferences:v1")).toBe("{}");
  });
});

describe("display preferences", () => {
  it("defaults to the Arena dark theme and ignores unknown values", () => {
    expect(parsePreferences(null)).toEqual({ theme: "dark", motion: "system" });
    expect(parsePreferences('{"theme":"neon","motion":"reduced"}')).toEqual({ theme: "dark", motion: "reduced" });
    expect(parsePreferences("not json")).toEqual({ theme: "dark", motion: "system" });
  });

  it("applies the same attributes in the boot script as at runtime", () => {
    localStorage.setItem("wordx:preferences:v1", JSON.stringify({ theme: "light", motion: "reduced" }));
    new Function(PREFERENCES_BOOT_SCRIPT)();
    expect(document.documentElement.dataset).toMatchObject({ theme: "light", motion: "reduced" });
    applyPreferences({ theme: "system", motion: "system" });
    expect(document.documentElement.dataset).toMatchObject({ theme: "system", motion: "system" });
  });
});
