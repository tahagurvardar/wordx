import { normalizeAnswer, validateAnswer } from "@/domain/normalization";
import type { DailyWordEntry } from "@/domain/repositories";
import type { SupportedLocale } from "@/domain/types";
import { draftRows } from "./word-packs/arena-draft";
import { DAILY_V1_WORDS } from "./word-packs/daily-v1";

// Editorial tooling only. Neither client nor server game loaders import drafts.
export const editorial = {
  version: "arena-v2-draft",
  activationUTC: null,
  status: "pending-human-review",
  provenance: "Original AI-authored clues plus WordX daily-v1 in the practice pool",
  license: "MIT",
  aliases: [],
} as const;

export function candidates(locale: SupportedLocale) {
  const daily: DailyWordEntry[] = draftRows.map(([id, difficulty, en, tr, english, clue, turkish, ipucu]) => {
    const answerDisplay = locale === "tr" ? turkish : english;
    return {
      id: "arena-v2-" + locale + "-" + id, difficulty, language: locale,
      category: locale === "tr" ? tr : en, answerDisplay,
      answerNormalized: normalizeAnswer(answerDisplay, locale),
      clue: locale === "tr" ? ipucu : clue, active: false, contentVersion: editorial.version,
    };
  });
  const practice = daily.concat(DAILY_V1_WORDS.filter(word => word.language === locale)
    .map(word => ({ ...word, active: false, contentVersion: editorial.version })));
  const ids = new Set<string>();
  const answers = new Set<string>();
  const clues = new Set<string>();
  for (const word of practice) {
    const key = word.answerNormalized;
    if (word.active || !validateAnswer(word.answerDisplay, locale).valid ||
        normalizeAnswer(word.answerDisplay, locale) !== key ||
        word.answerDisplay.normalize("NFC") !== word.answerDisplay ||
        ids.has(word.id) || answers.has(key) || clues.has(word.clue) ||
        word.clue.length < 18 || word.clue.normalize("NFC") !== word.clue ||
        word.clue.split(/[^\p{L}]+/u).some(token => normalizeAnswer(token, locale) === key)) {
      throw Error("Invalid draft or inherited entry " + word.id);
    }
    ids.add(word.id);
    answers.add(key);
    clues.add(word.clue);
  }
  if (practice.length < 200 || daily.length < 150 || daily.length % 5) throw Error("Incomplete candidate pool");
  const categories = new Set(daily.map(word => word.category));
  if (categories.size !== 5) throw Error("Category mismatch");
  for (const category of categories) {
    for (const difficulty of ["easy","medium","hard"]) {
      if (daily.filter(word => word.category === category && word.difficulty === difficulty).length !== 10) {
        throw Error("Unbalanced candidate category " + category);
      }
    }
  }
  return { daily, practice };
}
