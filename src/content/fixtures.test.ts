import { describe, expect, it } from "vitest";
import { developmentWords } from "@/content/fixtures";
import { wordFixtureSchema } from "@/content/schema";

describe("development word fixture", () => {
  it("passes the Zod content contract", () => {
    expect(wordFixtureSchema.safeParse(developmentWords).success).toBe(true);
  });

  it("contains twelve words per language and every difficulty", () => {
    for (const language of ["tr", "en"] as const) {
      const words = developmentWords.filter((word) => word.language === language);
      expect(words).toHaveLength(12);
      expect(new Set(words.map(({ difficulty }) => difficulty))).toEqual(
        new Set(["easy", "medium", "hard"]),
      );
    }
  });

  it("contains no duplicate normalized answer within a language", () => {
    const keys = developmentWords.map(({ language, answerNormalized }) => `${language}:${answerNormalized}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
