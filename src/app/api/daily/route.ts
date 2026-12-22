import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { PrismaDailyProgressRepository } from "@/adapters/prisma-daily-progress-repository";
import { applyDaily, dailyCommand, officialDaily } from "@/application/official-daily";
import { GAME_CONFIG } from "@/config/game";
import { DailyService, DailyServiceError } from "@/server/daily/daily-service";
import { signDailySession, verifyDailySession } from "@/server/daily/session-signing";
import { utcDateKey } from "@/domain/daily-selection";
import { getPrisma } from "@/server/database";
import { getServerEnvironment, sessionCookieAttributes } from "@/server/env";
import { getServerSession } from "@/server/session";
import { boundedJson, RequestError } from "@/server/request";
import { DatabaseRateLimiter, InMemoryRateLimiter, sensitiveRateLimitKey } from "@/server/rate-limit";
import { logger } from "@/server/operations/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// No proxy header is trusted as an identity, so guests are limited without an address. A request
// carrying a server-signed Daily cookie spends its own per-session budget; only cookie-less requests
// (new guests) share the instance-wide start cap, so flooding without a cookie cannot lock out
// players who already hold a session. Starting sessions is itself capped by that start budget, and a
// high instance-wide backstop bounds the total. Buckets are per instance (no shared guest store).
const guestStartQuota = new InMemoryRateLimiter();
const guestSessionQuota = new InMemoryRateLimiter();
const guestBackstop = new InMemoryRateLimiter();

async function guestQuotaDecision(request: NextRequest) {
  const signed = ["tr", "en"].map((code) => request.cookies.get("wordx_daily_" + code)?.value)
    .find((token) => token && verifyDailySession(token));
  if (!signed) return guestStartQuota.consume("guest-daily-start", 120, 60);
  // Per-session first: a request refused here must not spend the backstop shared with other guests.
  const own = await guestSessionQuota.consume(sensitiveRateLimitKey("daily-guest", signed), 90, 60);
  return own.allowed ? guestBackstop.consume("guest-daily-all", 3_000, 60) : own;
}

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "cache-control": "no-store, private" } });
}

async function handle(request: NextRequest) {
  try {
    // Charge the caller's quota before the body is read or parsed.
    const userId = (await getServerSession(request.headers))?.user.id;
    const quota = userId
      ? await new DatabaseRateLimiter(getPrisma()).consume(sensitiveRateLimitKey("daily", userId), 120, 60)
      : await guestQuotaDecision(request);
    if (!quota.allowed) return reply({ error: "RATE_LIMITED" }, 429);
    const command = request.method === "POST" ? dailyCommand.parse(await boundedJson(request)) : undefined;
    const locale = command?.locale ?? request.nextUrl.searchParams.get("locale");
    if (locale !== "tr" && locale !== "en") return reply({ error: "INVALID_LOCALE" }, 400);
    const env = getServerEnvironment();
    const now = new Date();
    const name = "wordx_daily_" + locale;
    const token = request.cookies.get(name)?.value;
    const cookie = token ? verifyDailySession(token) : null;
    const session = cookie?.date === utcDateKey(now) && cookie.locale === locale ? cookie : null;
    if (userId) {
      const db = getPrisma();
      const practice = command?.operation === "start" ? command.mode === "practice"
        : command && !command.attempt && session?.mode === "practice";
      if (!practice) {
        const result = await officialDaily(db, userId, locale, command, now);
        const progress = await new PrismaDailyProgressRepository(db, userId).read(locale, true);
        return reply({ ...result, progress, persistence: "saved" });
      }
    }
    if (command && command.operation !== "start" && (command.attempt || command.revision !== undefined)) {
      return reply({ error: "SESSION_EXPIRED" }, 409);
    }
    const daily = new DailyService(new ContentPackWordRepository(getServerEnvironment().contentPreview), () => now, getServerEnvironment().contentPreview);
    if (!session && !command) return reply({ state: null, persistence: "guest" });
    const result = command?.operation === "start"
      ? await daily.start(locale, command.mode, session)
      : session ? await applyDaily(daily, session, command) : null;
    if (!result) return reply({ error: "SESSION_EXPIRED" }, 409);
    const response = reply({ state: result.state, persistence: "guest" });
    response.cookies.set(name, signDailySession(result.session), {
      ...sessionCookieAttributes(env),
      maxAge: GAME_CONFIG.daily.cookieMaxAgeSeconds,
    });
    return response;
  } catch (error) {
    if (error instanceof RequestError) return reply({ error: "INVALID_REQUEST" }, error.status);
    if (error instanceof z.ZodError) return reply({ error: "INVALID_REQUEST" }, 400);
    if (error instanceof DailyServiceError) return reply({ error: error.code }, error.code === "SESSION_EXPIRED" ? 409 : 400);
    logger.error({ event: "daily_unavailable", route: "/api/daily", retryable: true });
    return reply({ error: "DAILY_UNAVAILABLE" }, 503);
  }
}

export const GET = handle;
export const POST = handle;
