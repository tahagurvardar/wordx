import { isPackServable, type ContentPreview } from "@/content/pack-registry";
import { developmentWords } from "@/content/fixtures";
import type { SupportedLocale, WordEntry } from "@/domain/types";

const pools = new Map<SupportedLocale, readonly WordEntry[]>();

// Resolves a practice pool by explicit version. practice-v2 is served only once it is approved and
// active, or in the isolated local preview, and is imported lazily so it stays out of other paths.
export async function loadPracticePack(
  version: string, locale: SupportedLocale, now: Date = new Date(), preview: ContentPreview | null = null,
): Promise<readonly WordEntry[]> {
  if (version === "fixtures-v1") return developmentWords.filter((word) => word.language === locale);
  if (version === "practice-v2" && isPackServable(version, now, preview)) {
    const cached = pools.get(locale);
    if (cached) return cached;
    const pool = (await import("@/content/word-packs/practice-v2")).practiceV2Words(locale);
    pools.set(locale, pool);
    return pool;
  }
  return [];
}
