import { describe, expect, it } from "vitest";
import { signDailySession, verifyDailySession, type DailySession } from "@/server/daily/session-signing";

const session: DailySession = {
  schemaVersion: 1, locale: "en", mode: "official", date: "2026-07-22", challengeNumber: 203,
  rulesVersion: "daily-r1", contentVersion: "daily-v1",
  wordIds: ["one", "two", "three", "four", "five"], currentIndex: 0, phase: "active",
  roundStartedAt: 1, deadline: 25_001, revealedIndex: null, revealConsumed: false,
  currentIncorrectGuesses: 0, score: 0, combo: 0, bestCombo: 0, results: [],
};

describe("signed Daily sessions", () => {
  it("round-trips valid state and rejects tampering or a different secret", () => {
    const token = signDailySession(session, "secret-a");
    expect(verifyDailySession(token, "secret-a")).toEqual(session);
    expect(verifyDailySession(`${token.slice(0, -1)}x`, "secret-a")).toBeNull();
    expect(verifyDailySession(token, "secret-b")).toBeNull();
  });

  it("stores identifiers and state but no answers", () => {
    const token = signDailySession(session, "secret-a");
    const payload = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString("utf8"));
    expect(payload).not.toHaveProperty("answer");
    expect(JSON.stringify(payload)).not.toContain("answerDisplay");
    expect(token.length).toBeLessThan(3_800);
  });
});
