import { DAILY_V1_WORDS } from "@/content/word-packs/daily-v1";
import type { DailyWordEntry, WordContentRepository } from "@/domain/repositories";
import type { SupportedLocale } from "@/domain/types";

export class ContentPackWordRepository implements WordContentRepository {
  async listActive(locale: SupportedLocale, contentVersion: string): Promise<readonly DailyWordEntry[]> {
    return DAILY_V1_WORDS.filter(
      (entry) => entry.active && entry.language === locale && entry.contentVersion === contentVersion,
    );
  }

  async getByIds(ids: readonly string[], contentVersion: string): Promise<readonly DailyWordEntry[]> {
    const byId = new Map(
      DAILY_V1_WORDS.filter((entry) => entry.contentVersion === contentVersion).map((entry) => [entry.id, entry]),
    );
    return ids.flatMap((id) => {
      const entry = byId.get(id);
      return entry ? [entry] : [];
    });
  }
}
