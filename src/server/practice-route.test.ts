import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/practice/route";
import { practiceV2Words } from "@/content/word-packs/practice-v2";
import { resetServerEnvironmentForTests } from "./env";

function post(command: unknown, token?: string) {
  return POST(new Request("http://localhost/api/practice", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ command, token }),
  }));
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  resetServerEnvironmentForTests();
});

describe("guest practice", () => {
  it.each(["tr", "en"] as const)("gates %s starts and protects both modes without account storage", async locale => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
    vi.stubEnv("WORDX_ENVIRONMENT", "test");
    vi.stubEnv("WORDX_PUBLIC_ACCOUNTS_ENABLED", "false");
    vi.stubEnv("WORDX_CONTENT_PREVIEW", "");
    resetServerEnvironmentForTests();
    const start = { type: "START", locale, mode: "CLASSIC" };
    expect((await post(start)).status).toBe(404);
    vi.stubEnv("WORDX_CONTENT_PREVIEW", "practice-v2");
    vi.stubEnv("WORDX_CONTENT_PREVIEW_FROM", "2026-06-01");
    resetServerEnvironmentForTests();
    for (const mode of ["CLASSIC", "QUICK_RUSH"]) {
      const response = await post({ ...start, mode });
      expect(response.headers.get("cache-control")).toContain("no-store");
      const state = await response.json();
      expect(state).toMatchObject({ phase: "active", count: mode === "CLASSIC" ? 10 : 210, contentVersion: "practice-v2" });
      const answer = practiceV2Words(locale).find(w => w.clue === state.word.clue)!.answerDisplay;
      expect(state).not.toHaveProperty("seed");
      expect(state).not.toHaveProperty("wordIds");
      expect(state.word).not.toHaveProperty("answer");
      const command = { type: "SUBMIT_GUESS", id: state.id, revision: state.revision, guess: answer };
      expect((await post({ ...command, score: 1 }, state.token)).status).toBe(400);
      expect((await post(command, state.token + "invalid")).status).toBe(409);
      expect((await post({ ...command, revision: 15 }, state.token)).status).toBe(409);
      const next = await (await post(command, state.token)).json();
      expect(next.results[0]).toMatchObject({ answer, outcome: "correct" });
      const resume = { id: state.id, type: "RESUME" };
      vi.advanceTimersByTime(60000);
      const resumed = await (await post(resume, next.token)).json();
      expect(resumed.phase).toBe(mode === "CLASSIC" ? "resolved" : "completed");
      vi.advanceTimersByTime(86400000);
      expect((await post(resume, next.token)).status).toBe(409);
    }
  });
});
