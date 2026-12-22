import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { loadPracticePack } from "@/adapters/practice-pack";
import { GAME_CONFIG } from "@/config/game";
import { selectDailyWords } from "@/domain/daily-selection";
import { readServerEnvironment } from "@/server/env";
import { DailyService } from "@/server/daily/daily-service";
import { DAILY_V1_WORDS } from "./word-packs/daily-v1";
import { dailySelectionConfig, isPackServable, PACK_POLICIES, resolveDailyPack, resolvePracticePack } from "./pack-registry";

const preview = { versions: ["daily-v2", "practice-v2"], from: "2026-06-01" } as const;
const day = (value: string) => new Date(`${value}T12:00:00.000Z`);

describe("pack registry", () => {
  it("keeps daily-v1 byte-for-byte immutable", () => {
    expect(createHash("sha256").update(JSON.stringify(DAILY_V1_WORDS)).digest("hex"))
      .toBe("132085eee12e52f398e83b2f648a551e7bac480dca69865f394bb2a90dcae737");
    expect(GAME_CONFIG.daily.contentVersion).toBe("daily-v1");
  });

  it("never schedules or approves an unreviewed pack", () => {
    for (const policy of PACK_POLICIES.filter((entry) => entry.version.endsWith("-v2"))) {
      expect(policy.approval).toBe("pending-human-review");
      expect(policy.activationUTC).toBeNull();
    }
    for (const policy of PACK_POLICIES.filter((entry) => entry.activationUTC)) {
      expect(policy.activationUTC).toMatch(/T00:00:00\.000Z$/);
    }
    for (const date of ["2026-01-01", "2026-12-22", "2030-01-01"]) {
      expect(resolveDailyPack(day(date)).version).toBe("daily-v1");
      expect(resolvePracticePack(day(date))).toBe("fixtures-v1");
      expect(isPackServable("daily-v2", day(date))).toBe(false);
      expect(isPackServable("practice-v2", day(date))).toBe(false);
    }
    expect(() => resolveDailyPack(day("2025-12-31"))).toThrow();
  });

  it("switches packs only at the preview UTC midnight and keeps challenge numbers continuous", () => {
    const lastV1 = new Date("2026-05-31T23:59:59.999Z");
    const firstV2 = new Date("2026-06-01T00:00:00.000Z");
    expect(resolveDailyPack(lastV1, preview).version).toBe("daily-v1");
    expect(resolveDailyPack(firstV2, preview)).toEqual({ version: "daily-v2", cycleEpoch: "2026-06-01", preview: true });
    const before = selectDailyWords(DAILY_V1_WORDS, "en", lastV1, dailySelectionConfig(lastV1, preview));
    expect(before.contentVersion).toBe("daily-v1");
    const config = dailySelectionConfig(firstV2, preview);
    expect(config.contentVersion).toBe("daily-v2");
    expect(config.challengeEpoch).toBe("2026-06-01");
    // The previewed pack restarts its own cycle but continues the public challenge numbering.
    expect(config.numberingEpoch).toBe("2026-01-01");
    const after = selectDailyWords(Array.from({ length: 5 }, (_, index) => ({
      ...DAILY_V1_WORDS[60 + index], id: `daily-v2-en-${index}`, contentVersion: "daily-v2",
    })), "en", firstV2, config);
    expect(after.challengeNumber).toBe(before.challengeNumber + 1);
    expect(after.cycleNumber).toBe(0);
  });

  it("serves unapproved words only through the explicit preview", async () => {
    expect(await loadPracticePack("practice-v2", "tr", day("2026-05-31"), preview)).toHaveLength(0);
    expect(isPackServable("daily-v2", day("2026-05-31"), preview)).toBe(false);
    const live = new ContentPackWordRepository(null, () => day("2026-12-22"));
    expect(await live.listActive("en", "daily-v2")).toEqual([]);
    expect(await live.getByIds(["daily-v2-en-101"], "daily-v2")).toEqual([]);
    expect(await loadPracticePack("practice-v2", "en", day("2026-12-22"))).toEqual([]);
    expect((await live.listActive("en", "daily-v1")).length).toBe(60);
    const previewed = new ContentPackWordRepository(preview, () => day("2026-12-22"));
    expect((await previewed.listActive("tr", "daily-v2")).length).toBe(150);
    expect((await loadPracticePack("practice-v2", "tr", day("2026-12-22"), preview)).length).toBe(210);
    expect((await loadPracticePack("fixtures-v1", "tr")).length).toBe(12);
  });

  it("keeps old daily-v1 sessions valid and rejects them under a different date's pack", async () => {
    let time = Date.parse("2026-05-31T10:00:00.000Z");
    const repository = new ContentPackWordRepository(preview, () => new Date(time));
    const service = new DailyService(repository, () => new Date(time), preview);
    const old = await service.start("en", "official");
    expect(old.session.contentVersion).toBe("daily-v1");
    expect((await service.resume(old.session)).state.phase).toBe("active");
    time = Date.parse("2026-06-01T00:00:00.000Z");
    await expect(service.resume(old.session)).rejects.toThrow(/another UTC date/);
    const fresh = await service.start("en", "official");
    expect(fresh.session.contentVersion).toBe("daily-v2");
    expect(fresh.session.challengeNumber).toBe(old.session.challengeNumber + 1);
    expect(fresh.session.wordIds.every((id) => id.startsWith("daily-v2-en-"))).toBe(true);
    expect((await service.resume(fresh.session)).state.phase).toBe("active");
    // Without the preview, the same session is no longer current.
    const production = new DailyService(new ContentPackWordRepository(null, () => new Date(time)), () => new Date(time));
    await expect(production.resume(fresh.session)).rejects.toThrow(/no longer current/);
  });
});

describe("content preview environment gate", () => {
  const local = { WORDX_ENVIRONMENT: "local", WORDX_PUBLIC_URL: "http://127.0.0.1:3100", WORDX_CONTENT_PREVIEW: "daily-v2,practice-v2", WORDX_CONTENT_PREVIEW_FROM: "2026-06-01" };

  it("is available only locally and rejects approved or unknown versions", () => {
    expect(readServerEnvironment(local).contentPreview).toEqual({ versions: ["daily-v2", "practice-v2"], from: "2026-06-01" });
    expect(readServerEnvironment({ ...local, WORDX_ENVIRONMENT: "test" }).contentPreview?.from).toBe("2026-06-01");
    expect(readServerEnvironment({ ...local, WORDX_CONTENT_PREVIEW: "" }).contentPreview).toBeNull();
    expect(() => readServerEnvironment({ ...local, WORDX_CONTENT_PREVIEW: "daily-v1" })).toThrow(/preview/);
    expect(() => readServerEnvironment({ ...local, WORDX_CONTENT_PREVIEW_FROM: "tomorrow" })).toThrow(/preview/);
    expect(() => readServerEnvironment({ ...local, WORDX_CONTENT_PREVIEW_FROM: "2026-02-29" })).toThrow(/preview/);
  });

  it.each(["preview", "staging", "production"])("is forbidden in %s", (classification) => {
    expect(() => readServerEnvironment({
      ...local, WORDX_ENVIRONMENT: classification, WORDX_PUBLIC_ACCOUNTS_ENABLED: "false",
      WORDX_PUBLIC_URL: "https://guest.example", WORDX_SESSION_SECRET: "a".repeat(32),
    })).toThrow(/Content preview is forbidden/);
  });
});
