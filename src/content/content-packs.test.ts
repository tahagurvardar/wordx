import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "@/config/game";
import { selectDailyWords } from "@/domain/daily-selection";
import { normalizeAnswer, validateAnswer } from "@/domain/normalization";
import { selectClassicWordsFromSeed, selectQuickRushWordsFromSeed } from "@/domain/selection";
import { dailySelectionConfig } from "./pack-registry";
import { DAILY_V1_WORDS } from "./word-packs/daily-v1";
import { DAILY_V2_WORDS } from "./word-packs/daily-v2";
import { practiceV2Words } from "./word-packs/practice-v2";

const locales = ["tr", "en"] as const;
const config = dailySelectionConfig(new Date("2026-06-01T00:00:00.000Z"), { versions: ["daily-v2"], from: "2026-06-01" });
const trial = (locale: "tr" | "en") => DAILY_V2_WORDS.filter((word) => word.language === locale);

describe("daily-v2 candidate pack", () => {
  it.each(locales)("holds 150 balanced %s entries that do not collide with daily-v1", (locale) => {
    const words = trial(locale);
    expect(words).toHaveLength(150);
    const inherited = new Set(DAILY_V1_WORDS.filter((word) => word.language === locale).map((word) => word.answerNormalized));
    expect(words.filter((word) => inherited.has(word.answerNormalized))).toEqual([]);
    for (const category of new Set(words.map((word) => word.category))) {
      for (const difficulty of ["easy", "medium", "hard"]) {
        expect(words.filter((word) => word.category === category && word.difficulty === difficulty)).toHaveLength(10);
      }
    }
    expect(new Set(words.map((word) => word.category)).size).toBe(5);
  });

  it("resolves every editorial problem found in review", () => {
    const row = (locale: "tr" | "en", id: string) => DAILY_V2_WORDS.find((word) => word.id === `daily-v2-${locale}-${id}`)!;
    expect(row("tr", "116").answerDisplay).toBe("kelebek");
    expect(row("tr", "127").answerDisplay).toBe("leylek");
    expect(row("tr", "128").answerDisplay).toBe("ıstakoz");
    expect(row("tr", "130").answerDisplay).toBe("somon");
    expect(row("tr", "228").answerDisplay).toBe("tepsi");
    expect(row("tr", "326").answerDisplay).toBe("reçel");
    expect(row("en", "415").answerDisplay).toBe("lightning");
    expect(row("tr", "415").answerDisplay).toBe("şimşek");
    expect(row("en", "527").answerDisplay).toBe("parachute");
    expect(row("tr", "109").clue).not.toMatch(/kemirgen/);
    expect(row("en", "509").category).toBe("Travel");
    expect(row("en", "509").answerDisplay).toBe("taxi");
    // Spelling-variant and homonym risks removed from the draft.
    const answers = DAILY_V2_WORDS.map((word) => word.answerDisplay);
    for (const risky of ["harbor", "mersin", "peygamberdevesi", "tavus", "tavuskuşu", "devekuşu", "guguk", "nihale", "pekmez", "muskat", "havalimanı", "tokmak"]) {
      expect(answers).not.toContain(risky);
    }
  });

  it("keeps dotted and dotless Turkish I distinct in every answer", () => {
    for (const word of trial("tr")) {
      expect(word.answerDisplay).toBe(word.answerDisplay.normalize("NFC"));
      expect(word.answerNormalized).toBe(word.answerDisplay.toLocaleUpperCase("tr"));
      expect(validateAnswer(word.answerDisplay, "tr").valid).toBe(true);
    }
    expect(["I", "İ", "ı", "i", "İ"].map((s) => normalizeAnswer(s, "tr"))).toEqual(["I", "İ", "I", "İ", "İ"]);
  });

  it.each(locales)("selects every %s word exactly once per 30-day cycle, independent of input order", (locale) => {
    const words = trial(locale);
    const days = Array.from({ length: 30 }, (_, index) => new Date(Date.UTC(2026, 5, index + 1, 23, 59, 59)));
    const picks = days.map((date) => {
      const result = selectDailyWords(words, locale, date, config);
      expect(result).toEqual(selectDailyWords([...words].reverse(), locale, new Date(date.getTime() - 86_000_000), config));
      return result.wordIds;
    });
    expect(new Set(picks.flat()).size).toBe(150);
    expect(selectDailyWords(words, locale, new Date("2026-07-01T00:00:00Z"), config).cycleNumber).toBe(1);
    expect(selectDailyWords(words, locale, new Date("2026-06-30T23:59:59Z"), config).cycleNumber).toBe(0);
    expect(() => selectDailyWords(words.slice(1), locale, new Date("2026-06-01T00:00:00Z"), config)).toThrow();
    const byId = new Map(words.map((word) => [word.id, word]));
    const mix = { easy: 0, medium: 0, hard: 0 };
    picks.flat().forEach((id) => { mix[byId.get(id)!.difficulty] += 1; });
    expect(mix).toEqual({ easy: 50, medium: 50, hard: 50 });
  });

  it("fits the 25 second Daily timer and keeps answers typeable", () => {
    expect(GAME_CONFIG.daily.roundSeconds).toBe(25);
    for (const word of DAILY_V2_WORDS) {
      const length = [...word.answerDisplay].length;
      expect(length).toBeGreaterThanOrEqual(2);
      expect(length).toBeLessThanOrEqual(12);
      expect(word.clue.length).toBeLessThanOrEqual(90);
    }
  });
});

describe("practice-v2 candidate pack", () => {
  it.each(locales)("combines 150 candidates and 60 inherited %s entries into 210", (locale) => {
    const pool = practiceV2Words(locale);
    expect(pool).toHaveLength(210);
    expect(pool.filter((word) => word.id.startsWith("daily-v1-"))).toHaveLength(60);
    for (const difficulty of ["easy", "medium", "hard"] as const) expect(pool.filter((word) => word.difficulty === difficulty)).toHaveLength(70);
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed += 1) {
      const selected = selectClassicWordsFromSeed(pool, locale, String(seed));
      expect(new Set(selected.map((entry) => entry.id)).size).toBe(GAME_CONFIG.classic.rounds);
      expect(selected.filter((entry) => entry.difficulty === "hard")).toHaveLength(3);
      selected.forEach((word) => seen.add(word.id));
    }
    expect(seen.size).toBe(210);
    const rush = selectQuickRushWordsFromSeed(pool, locale, "replay");
    expect(new Set(rush.map((word) => word.id)).size).toBe(210);
    expect(rush).toEqual(selectQuickRushWordsFromSeed([...pool].reverse(), locale, "replay"));
    // 210 words cannot run out inside the 60 second Quick Rush session at one word per second.
    expect(rush.length).toBeGreaterThan(GAME_CONFIG.quickRush.sessionSeconds);
  });
});
