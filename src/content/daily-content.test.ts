import { describe, expect, it } from "vitest";
import { dailyContentPackSchema } from "@/content/daily-schema";
import { DAILY_V1_WORDS } from "@/content/word-packs/daily-v1";

describe("Daily content pack", () => {
  it("contains a validated, balanced 60-word pack per locale", () => {
    expect(() => dailyContentPackSchema.parse(DAILY_V1_WORDS)).not.toThrow();
    for (const locale of ["tr", "en"] as const) {
      const entries = DAILY_V1_WORDS.filter((entry) => entry.language === locale);
      expect(entries).toHaveLength(60);
      expect(entries.filter((entry) => entry.difficulty === "easy")).toHaveLength(20);
      expect(entries.filter((entry) => entry.difficulty === "medium")).toHaveLength(20);
      expect(entries.filter((entry) => entry.difficulty === "hard")).toHaveLength(20);
    }
  });

  it("rejects duplicate answers and answer-bearing clues", () => {
    const duplicate = DAILY_V1_WORDS.map((entry) => ({ ...entry }));
    duplicate[1] = { ...duplicate[1], answerDisplay: duplicate[0].answerDisplay, answerNormalized: duplicate[0].answerNormalized };
    expect(dailyContentPackSchema.safeParse(duplicate).success).toBe(false);

    const leaked = DAILY_V1_WORDS.map((entry) => ({ ...entry }));
    leaked[0] = { ...leaked[0], clue: `The hidden token is ${leaked[0].answerDisplay} inside this clue.` };
    expect(dailyContentPackSchema.safeParse(leaked).success).toBe(false);
  });
});
