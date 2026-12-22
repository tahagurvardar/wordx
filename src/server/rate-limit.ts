export interface RateLimitDecision { allowed: boolean; retryAfterSeconds: number; }
export interface RateLimiter { consume(key: string, limit: number, windowSeconds: number): Promise<RateLimitDecision>; }

export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, { count: number; resetsAt: number }>();
  constructor(private readonly now: () => number = Date.now) {}
  async consume(key: string, limit: number, windowSeconds: number): Promise<RateLimitDecision> {
    const current = this.now();
    // Bounded memory: sweep expired windows once the map grows (per-session keys are attacker-creatable).
    if (!this.buckets.has(key) && this.buckets.size >= 2_048) {
      for (const [name, entry] of this.buckets) if (entry.resetsAt <= current) this.buckets.delete(name);
      if (this.buckets.size >= 2_048) return { allowed: false, retryAfterSeconds: windowSeconds };
    }
    const existing = this.buckets.get(key);
    const bucket = !existing || existing.resetsAt <= current ? { count: 0, resetsAt: current + windowSeconds * 1_000 } : existing;
    bucket.count += 1;
    this.buckets.set(key, bucket);
    return { allowed: bucket.count <= limit, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetsAt - current) / 1_000)) };
  }
}

// One statement per decision: concurrent callers serialize on the row lock taken by
// ON CONFLICT, so exactly `limit` requests are admitted per fixed window. Storage
// errors deny the request (fail closed) and are logged without the key.
export class DatabaseRateLimiter implements RateLimiter {
  constructor(private readonly prisma: PrismaClient, private readonly now: () => number = Date.now) {}
  async consume(key: string, limit: number, windowSeconds: number): Promise<RateLimitDecision> {
    const now = BigInt(this.now());
    const windowEndsAt = now + BigInt(windowSeconds * 1_000);
    try {
      const [bucket] = await this.prisma.$queryRaw<{ count: number; windowEndsAt: bigint }[]>`
        INSERT INTO "QuotaBucket" ("key", "count", "windowEndsAt") VALUES (${key}, 1, ${windowEndsAt})
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN "QuotaBucket"."windowEndsAt" <= ${now} THEN 1
                         ELSE LEAST("QuotaBucket"."count" + 1, ${limit + 1}) END,
          "windowEndsAt" = CASE WHEN "QuotaBucket"."windowEndsAt" <= ${now} THEN ${windowEndsAt}
                                ELSE "QuotaBucket"."windowEndsAt" END
        RETURNING "count", "windowEndsAt"`;
      const retryAfterSeconds = Math.max(1, Math.ceil(Number(bucket.windowEndsAt - now) / 1_000));
      return { allowed: bucket.count <= limit, retryAfterSeconds };
    } catch {
      logger.error({ event: "quota_unavailable", errorCategory: "DATABASE_UNAVAILABLE", retryable: true });
      return { allowed: false, retryAfterSeconds: windowSeconds };
    }
  }
}

export function sensitiveRateLimitKey(operation: string, subject: string): string {
  const env = getServerEnvironment();
  const secret = env.betterAuthSecret ?? env.sessionSecret ?? "wordx-local-rate-limit-key";
  return `wordx:${operation}:${createHmac("sha256", secret).update(subject).digest("hex")}`;
}

// Auth routes use Better Auth's database-backed limiter. Custom production routes must
// provide an equivalent shared adapter before horizontally scaled deployment.
export const testRateLimiter = new InMemoryRateLimiter();
import { createHmac } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { getServerEnvironment } from "./env";
import { logger } from "./operations/logger";
