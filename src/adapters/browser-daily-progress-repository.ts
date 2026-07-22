import { z } from "zod";
import { GAME_CONFIG } from "@/config/game";
import { dailyCompletionRecordSchema, summarizeDailyProgress } from "@/domain/daily-progress";
import type { DailyCompletionRecord, DailyProgressRepository } from "@/domain/repositories";
import type { SupportedLocale } from "@/domain/types";

const storageSchema = z.object({
  schemaVersion: z.literal(1),
  completions: z.array(dailyCompletionRecordSchema).max(GAME_CONFIG.daily.progressHistoryLimit),
});

export class BrowserDailyProgressRepository implements DailyProgressRepository {
  private key(locale: SupportedLocale) {
    return `wordx:daily-progress:v1:${locale}`;
  }

  private records(locale: SupportedLocale): DailyCompletionRecord[] {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(this.key(locale));
      if (!raw) return [];
      return storageSchema.parse(JSON.parse(raw)).completions;
    } catch {
      return [];
    }
  }

  async hasOfficialCompletion(locale: SupportedLocale, date: string) {
    return this.records(locale).some((record) => record.date === date);
  }

  async read(locale: SupportedLocale) {
    return summarizeDailyProgress(this.records(locale));
  }

  async save(record: DailyCompletionRecord) {
    const parsed = dailyCompletionRecordSchema.parse(record);
    const records = this.records(record.locale);
    if (!records.some((item) => item.date === record.date)) records.push(parsed);
    const summary = summarizeDailyProgress(records);
    window.localStorage.setItem(this.key(record.locale), JSON.stringify({ schemaVersion: 1, completions: summary.completions }));
    return summary;
  }
}
