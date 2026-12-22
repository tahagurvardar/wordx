import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DailyChallengeGame } from "@/components/daily-challenge-game";
import type { DailyCompletionRecord } from "@/domain/repositories";
import { getDictionary } from "@/i18n/dictionaries";

const accountCopy = getDictionary("en").account;

const emptyResponse = () => Promise.resolve(new Response(JSON.stringify({ state: null }), {
  status: 200,
  headers: { "content-type": "application/json" },
}));

const completed: DailyCompletionRecord = {
  schemaVersion: 1, locale: "en", date: "2026-07-22", challengeNumber: 203, score: 0,
  correctRounds: 0, timedOutRounds: 5, incorrectGuesses: 0, revealsUsed: 0,
  revealRound: null, bestCombo: 0, averageCorrectMilliseconds: null,
  completedAt: "2026-07-22T12:00:00.000Z", rulesVersion: "daily-r1", contentVersion: "daily-v1",
  rounds: Array.from({ length: 5 }, (_, index) => ({
    wordId: `word-${index}`, outcome: "timed-out" as const, responseMilliseconds: 25_000,
    incorrectGuesses: 0, revealUsed: false,
    score: { base: 0, revealPenalty: 0, incorrectGuessPenalty: 0, timeBonus: 0, comboBonus: 0, riskMultiplier: 0, total: 0 },
  })),
};

describe("DailyChallengeGame", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(emptyResponse));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("offers an English official attempt for an unplayed date", async () => {
    render(<DailyChallengeGame locale="en" meta={{ date: "2026-07-22", challengeNumber: 203 }} accountCopy={accountCopy} />);
    expect(await screen.findByRole("button", { name: "Start official attempt" })).toBeEnabled();
    expect(screen.getByText("2026-07-22 UTC")).toBeInTheDocument();
  });

  it("offers Practice instead of another official attempt after local completion", async () => {
    localStorage.setItem("wordx:daily-progress:v1:en", JSON.stringify({ schemaVersion: 1, completions: [completed] }));
    render(<DailyChallengeGame locale="en" meta={{ date: "2026-07-22", challengeNumber: 203 }} accountCopy={accountCopy} />);
    expect(await screen.findByRole("button", { name: "Play Practice" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Start official attempt" })).not.toBeInTheDocument();
  });
});
