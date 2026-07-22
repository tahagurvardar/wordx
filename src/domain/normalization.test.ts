import { describe, expect, it } from "vitest";
import { answersMatch, normalizeAnswer, validateAnswer } from "@/domain/normalization";

describe("Turkish normalization", () => {
  it("matches dotted i with its Turkish uppercase form", () => {
    expect(answersMatch("bilgisayar", "BİLGİSAYAR", "tr")).toBe(true);
  });

  it("matches dotless ı with uppercase I", () => {
    expect(answersMatch("ışık", "IŞIK", "tr")).toBe(true);
  });

  it("does not collapse dotted and dotless I", () => {
    expect(answersMatch("ISIK", "IŞIK", "tr")).toBe(false);
  });

  it("normalizes composed and decomposed Unicode consistently", () => {
    expect(normalizeAnswer("go\u0308l", "tr")).toBe(normalizeAnswer("göl", "tr"));
  });

  it("recognizes every Turkish-specific case pair", () => {
    expect(answersMatch("iı şğüöç", "İI ŞĞÜÖÇ", "tr")).toBe(false);
    expect(normalizeAnswer("iışğüöç", "tr")).toBe("İIŞĞÜÖÇ");
  });
});

describe("English normalization", () => {
  it("matches case-insensitively", () => {
    expect(answersMatch("keyboard", "KEYBOARD", "en")).toBe(true);
  });

  it("ignores surrounding whitespace", () => {
    expect(answersMatch("  keyboard\t", "keyboard", "en")).toBe(true);
  });
});

describe("answer validation", () => {
  it.each([
    ["two words", "en", "internal-space"],
    ["word!", "en", "invalid-character"],
    ["can't", "en", "invalid-character"],
    ["", "tr", "empty"],
    ["café", "en", "invalid-character"],
  ] as const)("rejects %j for %s", (input, locale, reason) => {
    expect(validateAnswer(input, locale)).toMatchObject({ valid: false, reason });
  });

  it("accepts a valid Turkish word after NFC normalization", () => {
    expect(validateAnswer("  go\u0308l  ", "tr")).toMatchObject({
      valid: true,
      display: "göl",
      normalized: "GÖL",
    });
  });
});
