import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "@/server/database";
import { developmentWords } from "@/content/fixtures";
import { practiceV2Words } from "@/content/word-packs/practice-v2";
import { officialDaily } from "./official-daily";
import { PlayConflict, PlayService, type PlayView } from "./play-service";

const db = getPrisma();
let now = Date.parse("2026-12-20T00:00:00Z");
const service = new PlayService(db, () => now);
let userId: string;
const begin = (mode = "CLASSIC") => service.execute(userId, { type: "START", mode, locale: "en" });
const act = ({ id, revision }: PlayView, type: string, guess?: string) =>
  service.execute(userId, { id, revision, type, ...(guess ? { guess } : {}) });
const answer = (view: PlayView) => developmentWords.find(w => w.clue === view.word!.clue)!.answerDisplay;
const resume = ({ id }: PlayView) => service.execute(userId, { type: "RESUME", id });

beforeEach(async () => {
  if (process.env.WORDX_ENVIRONMENT !== "test" || process.env.WORDX_TEST_DATABASE_URL !== process.env.DATABASE_URL) throw Error("Test DB required");
  const email = "official-play@example.test";
  await db.user.deleteMany({ where: { email } });
  userId = (await db.user.create({ data: { name: "Synthetic", email } })).id;
});
afterAll(() => db.$disconnect());

describe("server-owned play", () => {
  it.each(["tr", "en"] as const)("pins the %s pack through rollover, completion and replay", async locale => {
    const clock = { time: Date.parse("2026-12-19T23:59:59Z") };
    const expanded = new PlayService(db, () => clock.time, { from: "2026-12-20", versions: ["practice-v2"] });
    const start = (mode: string) => expanded.execute(userId, { type: "START", mode, locale });
    const send = ({ id, revision }: PlayView, type: string, guess?: string) =>
      expanded.execute(userId, { id, revision, type, ...(guess ? { guess } : {}) });
    const old = await start("QUICK_RUSH");
    clock.time += 1000;
    expect(await start("QUICK_RUSH")).toMatchObject({ id: old.id, count: 12, contentVersion: "fixtures-v1" });
    clock.time = old.deadline!;
    const resume = (id: string) => expanded.execute(userId, { id, type: "RESUME" });
    expect((await resume(old.id)).phase).toBe("completed");
    const words = practiceV2Words(locale);
    const solve = async (view: PlayView) => {
      const word = words.find(w => w.clue === view.word!.clue)!;
      expect(view.word).not.toHaveProperty("answerDisplay");
      expect(view.word!.mask.every(letter => letter === null)).toBe(true);
      return send(view, "SUBMIT_GUESS", word.answerDisplay);
    };
    let classic = await start("CLASSIC");
    expect(classic).toMatchObject({ count: 10, contentVersion: "practice-v2", deadline: clock.time + 75000 });
    for (let i = 0; i < 10; i++) classic = await send(await solve(classic), "ADVANCE");
    expect(classic.phase).toBe("completed");
    expect(new Set(classic.results.map(r => r.answer)).size).toBe(10);
    expect((await resume(classic.id)).score).toBe(classic.score);
    const rush = await start("QUICK_RUSH");
    expect(rush).toMatchObject({ count: 210, contentVersion: "practice-v2", deadline: clock.time + 60000 });
    expect((await solve(rush)).results[0].outcome).toBe("correct");
    clock.time = rush.deadline!;
    expect((await resume(rush.id)).phase).toBe("completed");
    await expect(send(rush, "SKIP")).rejects.toThrow(PlayConflict);
    const where = { userId, verified: true, contentVersion: "practice-v2" };
    expect(await db.classicGameResult.count({ where })).toBe(1);
    expect(await db.quickRushGameResult.count({ where })).toBe(1);
    expect(await db.progressionLedgerEntry.count({ where: { userId, verified: true } })).toBe(3);
  });
  it("does not disclose the seed or active solution and rejects forged requests, foreign owners and stale actions", async () => {
    const [first, duplicate] = await Promise.all([begin(), begin()]);
    expect(first.id).toBe(duplicate.id);
    expect(first).not.toHaveProperty("seed");
    expect(JSON.stringify(first)).not.toContain(answer(first));
    const { id, revision } = first;
    for (const extra of [{ score: 10 }, { outcome: "correct" }, { nowMs: now + 1e6 }, { idempotencyKey: crypto.randomUUID() }, { snapshot: "{}" }]) {
      await expect(service.execute(userId, { id, revision, type: "REVEAL", ...extra })).rejects.toThrow();
    }
    await expect(service.execute("foreign", { id, type: "RESUME" })).rejects.toThrow(PlayConflict);
    await expect(act(first, "SKIP")).rejects.toThrow(PlayConflict);
    const race = await Promise.allSettled([act(first, "FREEZE"), act(first, "FREEZE")]);
    expect(race.filter(x => x.status === "fulfilled")).toHaveLength(1);
    const next = await resume(first);
    expect(next.deadline).toBe(first.deadline! + 5000);
    await expect(act(first, "REVEAL")).rejects.toThrow(PlayConflict);
    await expect(act(next, "FREEZE")).rejects.toThrow(PlayConflict);
    const risk = await act(next, "ACTIVATE_RISK");
    await expect(act(risk, "REVEAL")).rejects.toThrow(PlayConflict);
    expect((await act(risk, "SUBMIT_GUESS", "wrongguess")).results[0].outcome).toBe("risk_failed");
  });

  it("binds Daily to owner, date and revision even under competing requests", async () => {
    const time = new Date("2026-12-22T23:59:55Z");
    const begin = () => officialDaily(db, userId, "tr", { operation: "start", mode: "official", locale: "tr" }, time);
    const [a, b] = await Promise.all([begin(), begin()]);
    if (!a.state || !b.state || !a.attempt || !b.attempt) throw Error("Expected active Daily");
    expect(a.attempt).toBe(b.attempt);
    expect(a.state.word).not.toHaveProperty("answer");
    const command = { operation: "reveal", locale: "tr", attempt: a.attempt, revision: a.revision } as const;
    await expect(officialDaily(db, "other", "tr", command, time)).rejects.toMatchObject({ code: "SESSION_EXPIRED" });
    const request = () => officialDaily(db, userId, "tr", command, time);
    const outcomes = await Promise.allSettled([request(), request()]);
    expect(outcomes.filter(r => r.status === "fulfilled")).toHaveLength(1);
    await expect(request()).rejects.toMatchObject({ code: "SESSION_EXPIRED" });
    const resumed = await officialDaily(db, userId, "tr", undefined, time);
    expect(resumed).toMatchObject({ revision: 1, state: { revealAvailable: false } });
    await expect(officialDaily(db, userId, "tr", command, new Date("2026-12-23T00:00:00Z"))).rejects.toMatchObject({ code: "SESSION_EXPIRED" });
    expect(await db.playSession.count({ where: { userId } })).toBe(1);
  });

  it("uses the stored deadline on reconnect and rejects mismatched versions or expired sessions", async () => {
    const first = await begin();
    now = first.deadline!;
    expect((await act(first, "SUBMIT_GUESS", answer(first))).results[0].outcome).toBe("timed_out");
    await db.playSession.update({ where: { id: first.id }, data: { contentVersion: "retired" } });
    await expect(resume(first)).rejects.toThrow(PlayConflict);
    const rush = await begin("QUICK_RUSH");
    await expect(act(rush, "REVEAL")).rejects.toThrow(PlayConflict);
    now = rush.deadline!;
    expect((await resume(rush)).phase).toBe("completed");
    now += 86_400_000;
    await expect(resume(rush)).rejects.toThrow(PlayConflict);
  });

  it("finalizes a perfect Classic and Rush once each with verified ledger and achievements", async () => {
    let classic = await begin();
    for (let i = 0; i < 10; i++) {
      classic = await act(classic, "SUBMIT_GUESS", answer(classic));
      if (i < 9) classic = await act(classic, "ADVANCE");
    }
    const finish = await Promise.allSettled([act(classic,"ADVANCE"),act(classic,"ADVANCE")]);
    expect(finish.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect((await resume(classic)).phase).toBe("completed");
    let rush = await begin("QUICK_RUSH");
    for (let i = 0; i < rush.count; i++) {
      rush = await act(rush, "SUBMIT_GUESS", answer(rush));
      now += 700;
      rush = await resume(rush);
    }
    expect(rush.phase).toBe("completed");
    expect(await db.classicGameResult.count({ where: { userId, verified: true } })).toBe(1);
    expect(await db.quickRushGameResult.count({ where: { userId, verified: true } })).toBe(1);
    expect(await db.progressionLedgerEntry.count({ where: { userId, verified: true } })).toBe(2);
    const achievements = new Set((await db.achievementUnlock.findMany({ where: { userId } })).map(item => item.key));
    expect(achievements.has("FIRST_CLASSIC_COMPLETION")).toBe(true);
    expect(achievements.has("FIRST_QUICK_RUSH_COMPLETION")).toBe(true);
    expect(achievements.has("QUICK_RUSH_ALL_WORDS")).toBe(true);
  });
});
