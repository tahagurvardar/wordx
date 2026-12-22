import { normalizeAnswer, validateAnswer } from "@/domain/normalization";
import type { SupportedLocale, WordEntry } from "@/domain/types";
import { DAILY_V1_WORDS } from "./daily-v1";
import { DAILY_V2_WORDS } from "./daily-v2";

// Unapproved 210-word practice pool per locale: the 150 daily-v2 entries plus the 60
// inherited daily-v1 entries. daily-v1 itself is never modified; entries are copied.
const STAMP = new Date("2026-01-01T00:00:00.000Z");

export function practiceV2Words(locale: SupportedLocale): WordEntry[] {
  const words = [...DAILY_V2_WORDS, ...DAILY_V1_WORDS].filter((word) => word.language === locale).map((word): WordEntry => ({
    id: word.id, language: word.language, answerDisplay: word.answerDisplay, answerNormalized: word.answerNormalized,
    clue: word.clue, category: word.category, difficulty: word.difficulty, active: true, createdAt: STAMP, updatedAt: STAMP,
  }));
  const ids = new Set<string>();
  const answers = new Set<string>();
  const clues = new Set<string>();
  for (const word of words) {
    if (!validateAnswer(word.answerDisplay, locale).valid || word.answerNormalized !== normalizeAnswer(word.answerDisplay, locale) ||
        ids.has(word.id) || answers.has(word.answerNormalized) || clues.has(word.clue)) {
      throw Error(`Invalid practice-v2 entry ${word.id}`);
    }
    ids.add(word.id);
    answers.add(word.answerNormalized);
    clues.add(word.clue);
  }
  if (words.length !== 210) throw Error(`practice-v2 ${locale} must have 210 entries, found ${words.length}`);
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    if (words.filter((word) => word.difficulty === difficulty).length !== 70) throw Error(`practice-v2 ${locale}/${difficulty} must have 70 entries`);
  }
  return words;
}
