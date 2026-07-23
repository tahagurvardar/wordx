import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter } from "./rate-limit";

describe("in-memory rate limiter", () => {
  it("is deterministic and resets after the bounded window", async () => {
    let now = 1_000;
    const limiter = new InMemoryRateLimiter(() => now);
    expect((await limiter.consume("reset:test", 1, 10)).allowed).toBe(true);
    expect((await limiter.consume("reset:test", 1, 10)).allowed).toBe(false);
    now += 10_001;
    expect((await limiter.consume("reset:test", 1, 10)).allowed).toBe(true);
  });
});
