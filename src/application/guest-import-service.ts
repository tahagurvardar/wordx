import { DailyAttemptSource, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { PrismaDailyProgressRepository } from "@/adapters/prisma-daily-progress-repository";
import { dailyCompletionRecordSchema } from "@/domain/daily-progress";
import { dailySelectionConfig } from "@/content/pack-registry";
import { selectDailyWords } from "@/domain/daily-selection";
import { getServerEnvironment } from "@/server/env";

const importItemSchema = z.object({
  mode: z.enum(["official", "practice"]).default("official"),
  record: z.unknown(),
}).strict();

export const guestImportInputSchema = z.object({
  records: z.array(importItemSchema).max(90),
}).strict();

export interface GuestImportSummary { imported: number; alreadyExisted: number; rejected: number }

export class GuestImportService {
  constructor(private readonly prisma: PrismaClient, private readonly now: () => Date = () => new Date()) {}

  async import(userId: string, input: unknown): Promise<GuestImportSummary> {
    const parsed = guestImportInputSchema.parse(input);
    const summary: GuestImportSummary = { imported: 0, alreadyExisted: 0, rejected: 0 };
    const preview = getServerEnvironment().contentPreview;
    const content = new ContentPackWordRepository(preview);
    const repository = new PrismaDailyProgressRepository(this.prisma, userId);
    const today = this.now().toISOString().slice(0, 10);
    for (const item of parsed.records) {
      const result = dailyCompletionRecordSchema.safeParse(item.record);
      if (!result.success || item.mode !== "official" || result.data.date > today || result.data.score !== result.data.rounds.reduce((sum, round) => sum + round.score.total, 0)) {
        summary.rejected += 1;
        continue;
      }
      const record = result.data;
      let selection;
      try {
        const noon = new Date(`${record.date}T12:00:00.000Z`);
        const config = dailySelectionConfig(noon, preview);
        if (config.contentVersion !== record.contentVersion) throw new Error("Pack mismatch.");
        const pool = await content.listActive(record.locale, record.contentVersion);
        selection = selectDailyWords(pool, record.locale, noon, config);
      }
      catch { summary.rejected += 1; continue; }
      if (selection.rulesVersion !== record.rulesVersion || selection.contentVersion !== record.contentVersion ||
          !selection.wordIds.every((id, index) => id === record.rounds[index]?.wordId)) {
        summary.rejected += 1;
        continue;
      }
      const version = `${record.rulesVersion}:${record.contentVersion}`;
      const existed = await repository.hasCompletion(record.locale, record.date, version);
      if (existed) { summary.alreadyExisted += 1; continue; }
      const saved = await repository.saveWithSource(record, DailyAttemptSource.GUEST_IMPORT);
      if (saved.created) summary.imported += 1;
      else summary.alreadyExisted += 1;
    }
    return summary;
  }
}
