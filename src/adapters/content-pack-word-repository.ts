import { isPackServable, type ContentPreview } from "@/content/pack-registry";
import { DAILY_V1_WORDS } from "@/content/word-packs/daily-v1";
import type { DailyWordEntry, WordContentRepository } from "@/domain/repositories";
import type { SupportedLocale } from "@/domain/types";

// Serves every registered Daily pack by explicit version. A pack that is not approved and
// active for the requested day yields no words (fail closed), unless the caller passes the
// isolated local preview. daily-v2 is imported lazily so it never loads unless servable.
async function packWords(version: string, now: Date, preview: ContentPreview | null): Promise<readonly DailyWordEntry[]> {
  if (version === "daily-v1") return DAILY_V1_WORDS;
  if (version === "daily-v2" && isPackServable(version, now, preview)) return (await import("@/content/word-packs/daily-v2")).DAILY_V2_WORDS;
  return [];
}

export class ContentPackWordRepository implements WordContentRepository {
  constructor(private readonly preview: ContentPreview | null = null, private readonly now: () => Date = () => new Date()) {}

  async listActive(locale: SupportedLocale, contentVersion: string): Promise<readonly DailyWordEntry[]> {
    const words = await packWords(contentVersion, this.now(), this.preview);
    return words.filter((entry) => entry.active && entry.language === locale && entry.contentVersion === contentVersion);
  }

  async getByIds(ids: readonly string[], contentVersion: string): Promise<readonly DailyWordEntry[]> {
    const words = await packWords(contentVersion, this.now(), this.preview);
    const byId = new Map(words.filter((entry) => entry.contentVersion === contentVersion).map((entry) => [entry.id, entry]));
    return ids.flatMap((id) => {
      const entry = byId.get(id);
      return entry ? [entry] : [];
    });
  }
}
