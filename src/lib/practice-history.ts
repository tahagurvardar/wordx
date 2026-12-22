import { z } from "zod";
import type { SupportedLocale } from "@/domain/types";

// Guest practice results kept only in this browser. Never sent to the server and
// never presented as verified progress.
export const PRACTICE_HISTORY_KEY = "wordx:practice-history:v1";
export const PRACTICE_HISTORY_LIMIT = 50;
const CHANGE_EVENT = "wordx:practice-change";

const recordSchema = z.object({
  id: z.string().min(1).max(120),
  mode: z.enum(["classic", "rush", "daily"]),
  locale: z.enum(["tr", "en"]),
  score: z.number().int().min(0).max(1_000_000),
  correct: z.number().int().min(0).max(1_000),
  total: z.number().int().min(0).max(1_000),
  completedAt: z.iso.datetime(),
});
const storageSchema = z.object({ schemaVersion: z.literal(1), records: z.array(recordSchema).max(PRACTICE_HISTORY_LIMIT) });

export type PracticeRecord = z.infer<typeof recordSchema>;
export type PracticeMode = PracticeRecord["mode"];

function storage(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

export function parsePracticeHistory(raw: string | null): PracticeRecord[] {
  try {
    return raw ? storageSchema.parse(JSON.parse(raw)).records : [];
  } catch {
    return [];
  }
}

export function readPracticeHistory(): PracticeRecord[] {
  const store = storage();
  try { return store ? parsePracticeHistory(store.getItem(PRACTICE_HISTORY_KEY)) : []; } catch { return []; }
}

export function bestPracticeScore(records: PracticeRecord[], mode: PracticeMode, locale: SupportedLocale): number | null {
  const scores = records.filter((record) => record.mode === mode && record.locale === locale).map((record) => record.score);
  return scores.length ? Math.max(...scores) : null;
}

/** Saves a completed guest game once (by id) and returns the best score before it. */
export function recordPractice(record: PracticeRecord): { previousBest: number | null; saved: boolean } {
  const parsed = recordSchema.parse(record);
  const records = readPracticeHistory();
  const previous = records.filter((item) => item.id !== parsed.id);
  const previousBest = bestPracticeScore(previous, parsed.mode, parsed.locale);
  if (records.some((item) => item.id === parsed.id)) return { previousBest, saved: false };
  const next = [parsed, ...records].slice(0, PRACTICE_HISTORY_LIMIT);
  const store = storage();
  if (!store) return { previousBest, saved: false };
  try {
    store.setItem(PRACTICE_HISTORY_KEY, JSON.stringify({ schemaVersion: 1, records: next }));
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return { previousBest, saved: true };
  } catch {
    return { previousBest, saved: false };
  }
}

/** Removes local practice results and the local Daily streak for both languages. */
export function clearPracticeData() {
  const store = storage();
  if (!store) return;
  for (const key of [PRACTICE_HISTORY_KEY, "wordx:daily-progress:v1:tr", "wordx:daily-progress:v1:en"]) {
    try { store.removeItem(key); } catch { /* storage blocked */ }
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribePracticeHistory(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
