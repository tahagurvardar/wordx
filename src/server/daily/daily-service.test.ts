import { describe, expect, it } from "vitest";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { DailyService, DailyServiceError } from "@/server/daily/daily-service";

describe("DailyService", () => {
  it("keeps answers out of active responses and accepts normal wrong guesses", async () => {
    const repository = new ContentPackWordRepository();
    let now = new Date("2026-07-22T10:00:00.000Z");
    const service = new DailyService(repository, () => now);
    const started = await service.start("en", "official");
    const [word] = await repository.getByIds([started.session.wordIds[0]], started.session.contentVersion);
    expect(started.state.phase).toBe("active");
    expect(started.state.resolution).toBeNull();
    expect(JSON.stringify(started.state)).not.toContain(word.answerDisplay);
    expect(JSON.stringify(started.state)).not.toContain("answerNormalized");

    const wrong = await service.submit(started.session, "wrong");
    expect(wrong.state.phase).toBe("active");
    expect(wrong.state.incorrectGuesses).toBe(1);
    now = new Date(now.getTime() + 1_000);
    const correct = await service.submit(wrong.session, word.answerDisplay);
    expect(correct.state.phase).toBe("resolved");
    expect(correct.state.resolution?.answer).toBe(word.answerDisplay);
    expect(correct.state.score).toBeGreaterThan(0);
  });

  it("allows one reveal across all five rounds and resolves server-side expiry", async () => {
    const repository = new ContentPackWordRepository();
    let time = Date.parse("2026-07-22T10:00:00.000Z");
    const service = new DailyService(repository, () => new Date(time));
    const started = await service.start("tr", "official");
    const revealed = await service.reveal(started.session);
    expect(revealed.state.word?.revealed?.character).toBeTruthy();
    await expect(service.reveal(revealed.session)).rejects.toBeInstanceOf(DailyServiceError);

    time += 25_000;
    const expired = await service.expire(revealed.session);
    expect(expired.state.resolution?.outcome).toBe("timed-out");
    const next = await service.advance(expired.session);
    expect(next.state.roundNumber).toBe(2);
    expect(next.state.revealAvailable).toBe(false);
  });
});
