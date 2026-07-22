import type { SupportedLocale } from "@/domain/types";

const LANGUAGE_TAGS: Record<SupportedLocale, string> = {
  tr: "tr-TR",
  en: "en-US",
};

const LETTER_PATTERNS: Record<SupportedLocale, RegExp> = {
  tr: /^[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZabcçdefgğhıijklmnoöprsştuüvyz]+$/u,
  en: /^[a-z]+$/iu,
};

export interface AnswerValidation {
  valid: boolean;
  display: string;
  normalized: string | null;
  reason: "empty" | "internal-space" | "invalid-character" | null;
}

export function normalizeAnswer(input: string, locale: SupportedLocale): string {
  return input
    .normalize("NFC")
    .trim()
    .toLocaleUpperCase(LANGUAGE_TAGS[locale]);
}

export function validateAnswer(
  input: string,
  locale: SupportedLocale,
): AnswerValidation {
  const display = input.normalize("NFC").trim();

  if (display.length === 0) {
    return { valid: false, display, normalized: null, reason: "empty" };
  }

  if (/\s/u.test(display)) {
    return {
      valid: false,
      display,
      normalized: null,
      reason: "internal-space",
    };
  }

  if (!/^\p{L}+$/u.test(display) || !LETTER_PATTERNS[locale].test(display)) {
    return {
      valid: false,
      display,
      normalized: null,
      reason: "invalid-character",
    };
  }

  return {
    valid: true,
    display,
    normalized: normalizeAnswer(display, locale),
    reason: null,
  };
}

export function answersMatch(
  candidate: string,
  expected: string,
  locale: SupportedLocale,
): boolean {
  const candidateResult = validateAnswer(candidate, locale);
  const expectedResult = validateAnswer(expected, locale);

  return (
    candidateResult.valid &&
    expectedResult.valid &&
    candidateResult.normalized === expectedResult.normalized
  );
}
