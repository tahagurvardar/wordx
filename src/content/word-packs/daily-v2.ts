import { dailyV2PackSchema } from "@/content/daily-schema";
import { normalizeAnswer } from "@/domain/normalization";
import type { Difficulty, SupportedLocale } from "@/domain/types";
import { draftRows } from "./arena-draft";

// Unapproved candidate pack. Loaded only through ContentPackWordRepository, and only when
// pack-registry.ts reports daily-v2 as approved and active, or in the isolated local preview.
function build(locale: SupportedLocale) {
  return draftRows.map(([id, difficulty, en, tr, english, clue, turkish, ipucu]) => {
    const answerDisplay = locale === "tr" ? turkish : english;
    return {
      id: `daily-v2-${locale}-${id}`,
      language: locale,
      answerDisplay,
      answerNormalized: normalizeAnswer(answerDisplay, locale),
      clue: locale === "tr" ? ipucu : clue,
      category: locale === "tr" ? tr : en,
      difficulty: difficulty as Difficulty,
      active: true as const,
      contentVersion: "daily-v2" as const,
    };
  });
}

export const DAILY_V2_WORDS = dailyV2PackSchema.parse([...build("tr"), ...build("en")]);
