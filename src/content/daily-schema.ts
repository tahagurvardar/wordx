import { z } from "zod";
import { normalizeAnswer, validateAnswer } from "@/domain/normalization";

export const dailyWordEntrySchema = z
  .object({
    id: z.string().regex(/^daily-v1-(tr|en)-[a-z0-9-]+$/),
    language: z.enum(["tr", "en"]),
    answerDisplay: z.string().min(2),
    answerNormalized: z.string().min(2),
    clue: z.string().min(18),
    category: z.string().min(2),
    difficulty: z.enum(["easy", "medium", "hard"]),
    active: z.literal(true),
    contentVersion: z.literal("daily-v1"),
  })
  .superRefine((entry, context) => {
    const answer = validateAnswer(entry.answerDisplay, entry.language);
    if (!answer.valid) {
      context.addIssue({ code: "custom", path: ["answerDisplay"], message: "Answer must be one valid word." });
    }
    if (entry.answerNormalized !== normalizeAnswer(entry.answerDisplay, entry.language)) {
      context.addIssue({ code: "custom", path: ["answerNormalized"], message: "Normalized answer is incorrect." });
    }
    const clueTokens = entry.clue
      .split(/[^\p{L}]+/u)
      .filter(Boolean)
      .map((token) => normalizeAnswer(token, entry.language));
    if (clueTokens.includes(entry.answerNormalized)) {
      context.addIssue({ code: "custom", path: ["clue"], message: "Clue must not contain the answer as a token." });
    }
  });

export const dailyContentPackSchema = z
  .array(dailyWordEntrySchema)
  .length(120)
  .superRefine((entries, context) => {
    const ids = new Set<string>();
    const answers = new Set<string>();
    for (const [index, entry] of entries.entries()) {
      if (ids.has(entry.id)) context.addIssue({ code: "custom", path: [index, "id"], message: "Duplicate id." });
      const answerKey = `${entry.language}:${entry.answerNormalized}`;
      if (answers.has(answerKey)) context.addIssue({ code: "custom", path: [index, "answerNormalized"], message: "Duplicate answer." });
      ids.add(entry.id);
      answers.add(answerKey);
    }
    for (const locale of ["tr", "en"] as const) {
      const localized = entries.filter((entry) => entry.language === locale);
      if (localized.length !== 60) context.addIssue({ code: "custom", message: `${locale} must contain exactly 60 entries.` });
      for (const difficulty of ["easy", "medium", "hard"] as const) {
        if (localized.filter((entry) => entry.difficulty === difficulty).length !== 20) {
          context.addIssue({ code: "custom", message: `${locale}/${difficulty} must contain exactly 20 entries.` });
        }
      }
      if (new Set(localized.map((entry) => entry.category)).size < 5) {
        context.addIssue({ code: "custom", message: `${locale} needs at least five categories.` });
      }
    }
  });

export type DailyContentPack = z.infer<typeof dailyContentPackSchema>;
