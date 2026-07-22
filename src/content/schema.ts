import { z } from "zod";
import { normalizeAnswer, validateAnswer } from "@/domain/normalization";

export const wordEntrySchema = z
  .object({
    id: z.string().min(1),
    language: z.enum(["tr", "en"]),
    answerDisplay: z.string().min(1),
    answerNormalized: z.string().min(1),
    clue: z.string().min(10),
    category: z.string().min(2),
    difficulty: z.enum(["easy", "medium", "hard"]),
    active: z.boolean(),
    createdAt: z.date(),
    updatedAt: z.date(),
  })
  .superRefine((entry, context) => {
    const validation = validateAnswer(entry.answerDisplay, entry.language);
    if (!validation.valid) {
      context.addIssue({
        code: "custom",
        path: ["answerDisplay"],
        message: "Answer must be a valid single word for its language.",
      });
    }
    if (
      entry.answerNormalized !==
      normalizeAnswer(entry.answerDisplay, entry.language)
    ) {
      context.addIssue({
        code: "custom",
        path: ["answerNormalized"],
        message: "Normalized answer does not match the display answer.",
      });
    }
  });

export const wordFixtureSchema = z
  .array(wordEntrySchema)
  .min(24)
  .superRefine((entries, context) => {
    const seen = new Set<string>();
    for (const [index, entry] of entries.entries()) {
      const key = `${entry.language}:${entry.answerNormalized}`;
      if (seen.has(key)) {
        context.addIssue({
          code: "custom",
          path: [index, "answerNormalized"],
          message: "Duplicate normalized answer in the same language.",
        });
      }
      seen.add(key);
    }
  });
