import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "@/config/game";
import { selectDailyWords } from "@/domain/daily-selection";
import { selectClassicWordsFromSeed, selectQuickRushWordsFromSeed } from "@/domain/selection";
import { normalizeAnswer, validateAnswer } from "@/domain/normalization";
import { candidates, editorial } from "./arena-candidate";

describe("unpublished bilingual pool", () => {
  it.each(["tr","en"] as const)("covers all %s entries without modifying the live version", locale => {
    const { daily, practice } = candidates(locale);
    expect(practice.every(word => !word.active)).toBe(true);
    expect(editorial.activationUTC).toBeNull();
    expect(GAME_CONFIG.daily.contentVersion).toBe("daily-v1");
    const trial = daily.map(word => ({ ...word, active: true }));
    const config = { ...GAME_CONFIG.daily, contentVersion: editorial.version };
    const ids = Array.from({ length: 30 }, (_, day) => {
      const date = new Date(Date.UTC(2026,0,day + 1));
      const result = selectDailyWords(trial, locale, date, config);
      expect(result).toEqual(selectDailyWords([...trial].reverse(), locale, new Date(+date + 86_399_999), config));
      return result.wordIds;
    }).flat();
    expect(new Set(ids).size).toBe(150);
    expect(selectDailyWords(trial, locale, new Date("2026-01-31T04:00:00+04:00"), config).cycleNumber).toBe(1);
    expect(() => selectDailyWords(trial.slice(1), locale, new Date(), config)).toThrow();
    const pool = practice.map(word => ({ ...word, active: true, createdAt: new Date(0), updatedAt: new Date(0) }));
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const selected = selectClassicWordsFromSeed(pool, locale, String(seed));
      expect(new Set(selected.map(entry => entry.id)).size).toBe(10);
      selected.forEach(word => seen.add(word.id));
    }
    expect(seen.size).toBe(210);
    const rush = selectQuickRushWordsFromSeed(pool, locale, "replay");
    expect(new Set(rush.map(word => word.id)).size).toBe(210);
    expect(rush).toEqual(selectQuickRushWordsFromSeed([...pool].reverse(), locale, "replay"));
  });

  it("keeps dotted and dotless Turkish I distinct", () => {
    expect(["I","İ","ı","i","I\u0307"].map(s => normalizeAnswer(s, "tr"))).toEqual(["I","İ","I","İ","İ"]);
    expect(validateAnswer("i\u0307", "tr").valid).toBe(false);
  });
});
