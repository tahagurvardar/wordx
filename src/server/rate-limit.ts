export interface RateLimitDecision { allowed: boolean; retryAfterSeconds: number; }
export interface RateLimiter { consume(key: string, limit: number, windowSeconds: number): Promise<RateLimitDecision>; }

export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, { count: number; resetsAt: number }>();
  constructor(private readonly now: () => number = Date.now) {}
  async consume(key: string, limit: number, windowSeconds: number): Promise<RateLimitDecision> {
    const current = this.now();
    const existing = this.buckets.get(key);
    const bucket = !existing || existing.resetsAt <= current ? { count: 0, resetsAt: current + windowSeconds * 1_000 } : existing;
    bucket.count += 1;
    this.buckets.set(key, bucket);
    return { allowed: bucket.count <= limit, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetsAt - current) / 1_000)) };
  }
}

export class DatabaseRateLimiter implements RateLimiter {
  constructor(private readonly prisma: PrismaClient, private readonly now: () => number = Date.now) {}
  async consume(key: string, limit: number, windowSeconds: number): Promise<RateLimitDecision> {
    const now = this.now();
    const windowMilliseconds = windowSeconds * 1_000;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.rateLimit.findUnique({ where: { key } });
        if (!existing || now - Number(existing.lastRequest) >= windowMilliseconds) {
          await tx.rateLimit.upsert({ where: { key }, create: { key, count: 1, lastRequest: BigInt(now) }, update: { count: 1, lastRequest: BigInt(now) } });
          return { allowed: true, retryAfterSeconds: windowSeconds };
        }
        const retryAfterSeconds = Math.max(1, Math.ceil((Number(existing.lastRequest) + windowMilliseconds - now) / 1_000));
        if (existing.count >= limit) return { allowed: false, retryAfterSeconds };
        await tx.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
        return { allowed: true, retryAfterSeconds };
      }, { isolationLevel: "Serializable" });
    } catch {
      return { allowed: false, retryAfterSeconds: windowSeconds };
    }
  }
}

export function sensitiveRateLimitKey(operation: string, subject: string): string {
  const secret = getServerEnvironment().betterAuthSecret ?? "wordx-local-rate-limit-key";
  return `wordx:${operation}:${createHmac("sha256", secret).update(subject).digest("hex")}`;
}

// Auth routes use Better Auth's database-backed limiter. Custom production routes must
// provide an equivalent shared adapter before horizontally scaled deployment.
export const testRateLimiter = new InMemoryRateLimiter();
import { createHmac } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { getServerEnvironment } from "./env";
