import type {
  DailyCompletionRecord,
  DailyProgressRepository,
  DailyProgressSummary,
  DailyWordEntry,
  WordContentRepository,
} from "@/domain/repositories";
import { summarizeDailyProgress } from "@/domain/daily-progress";
import type { SupportedLocale } from "@/domain/types";

export class MemoryWordContentRepository implements WordContentRepository {
  constructor(private readonly entries: readonly DailyWordEntry[]) {}

  async listActive(locale: SupportedLocale, contentVersion: string) {
    return this.entries.filter((entry) => entry.active && entry.language === locale && entry.contentVersion === contentVersion);
  }

  async getByIds(ids: readonly string[], contentVersion: string) {
    const entries = new Map(this.entries.filter((entry) => entry.contentVersion === contentVersion).map((entry) => [entry.id, entry]));
    return ids.map((id) => entries.get(id)).filter((entry): entry is DailyWordEntry => entry !== undefined);
  }
}

export class MemoryDailyProgressRepository implements DailyProgressRepository {
  private readonly records = new Map<SupportedLocale, DailyCompletionRecord[]>();

  async hasOfficialCompletion(locale: SupportedLocale, date: string) {
    return (this.records.get(locale) ?? []).some((record) => record.date === date);
  }

  async read(locale: SupportedLocale): Promise<DailyProgressSummary> {
    return summarizeDailyProgress(this.records.get(locale) ?? []);
  }

  async save(record: DailyCompletionRecord): Promise<DailyProgressSummary> {
    const current = this.records.get(record.locale) ?? [];
    if (!current.some((item) => item.date === record.date)) current.push(record);
    this.records.set(record.locale, current);
    return summarizeDailyProgress(current);
  }
}
