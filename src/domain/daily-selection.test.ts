import { describe, expect, it } from "vitest";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { GAME_CONFIG } from "@/config/game";
import { DailySelectionError, selectDailyWords, utcDateKey } from "@/domain/daily-selection";

describe("Daily selection", () => {
  const repository = new ContentPackWordRepository();

  it("is stable for a UTC date and independent of source order", async () => {
    const words = await repository.listActive("en", GAME_CONFIG.daily.contentVersion);
    const date = new Date("2026-04-17T23:59:59.000Z");
    expect(selectDailyWords(words, "en", date)).toEqual(selectDailyWords([...words].reverse(), "en", date));
    expect(utcDateKey(date)).toBe("2026-04-17");
  });

  it("selects no repeated word before a 12-day cycle is exhausted", async () => {
    const words = await repository.listActive("tr", GAME_CONFIG.daily.contentVersion);
    const selected = new Set<string>();
    for (let day = 0; day < 12; day += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + day));
      const challenge = selectDailyWords(words, "tr", date);
      expect(challenge.wordIds).toHaveLength(5);
      for (const id of challenge.wordIds) {
        expect(selected.has(id)).toBe(false);
        selected.add(id);
      }
    }
    expect(selected.size).toBe(60);
  });

  it("separates locales and reports an insufficient pool", async () => {
    const en = await repository.listActive("en", GAME_CONFIG.daily.contentVersion);
    const tr = await repository.listActive("tr", GAME_CONFIG.daily.contentVersion);
    const date = new Date("2026-06-01T12:00:00.000Z");
    expect(selectDailyWords(en, "en", date).wordIds).not.toEqual(selectDailyWords(tr, "tr", date).wordIds);
    expect(() => selectDailyWords(en.slice(0, 4), "en", date)).toThrow(DailySelectionError);
  });
});
