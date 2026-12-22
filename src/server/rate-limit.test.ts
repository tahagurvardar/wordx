import type { PrismaClient } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseRateLimiter, InMemoryRateLimiter } from "./rate-limit";
import { logger } from "./operations/logger";

afterEach(() => vi.restoreAllMocks());

describe("in-memory rate limiter", () => {
  it("bounds new keys without ejecting active buckets and recovers after expiry", async () => {
    let now = 0;
    const limiter = new InMemoryRateLimiter(() => now);
    for (let n = 0; n < 2048; n++) expect((await limiter.consume(String(n), 2, 60)).allowed).toBe(true);
    expect((await limiter.consume("extra", 2, 60)).allowed).toBe(false);
    expect((await limiter.consume("0", 2, 60)).allowed).toBe(true);
    now = 60_000;
    expect((await limiter.consume("extra", 2, 60)).allowed).toBe(true);
  });
  it("is deterministic and resets after the bounded window", async () => {
    let now = 1_000;
    const limiter = new InMemoryRateLimiter(() => now);
    expect((await limiter.consume("reset:test", 1, 10)).allowed).toBe(true);
    expect((await limiter.consume("reset:test", 1, 10)).allowed).toBe(false);
    now += 10_001;
    expect((await limiter.consume("reset:test", 1, 10)).allowed).toBe(true);
  });
});

describe("database rate limiter", () => {
  it("fails closed and logs no key or driver detail when storage errors", async () => {
    const log = vi.spyOn(logger, "error").mockImplementation(() => {});
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error("connection refused at 10.0.0.5 key=wordx:secret")) };
    const decision = await new DatabaseRateLimiter(prisma as unknown as PrismaClient).consume("wordx:play:abc", 5, 60);
    expect(decision).toEqual({ allowed: false, retryAfterSeconds: 60 });
    expect(log).toHaveBeenCalledWith({ event: "quota_unavailable", errorCategory: "DATABASE_UNAVAILABLE", retryable: true });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/abc|10\.0\.0\.5|secret/);
  });

  it("denies when the storage reply is empty instead of admitting by default", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => {});
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([]) };
    expect((await new DatabaseRateLimiter(prisma as unknown as PrismaClient).consume("k", 5, 30)).allowed).toBe(false);
  });
});
