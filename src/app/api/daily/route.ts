import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { PrismaDailyProgressRepository } from "@/adapters/prisma-daily-progress-repository";
import { GAME_CONFIG } from "@/config/game";
import { DailyService, DailyServiceError } from "@/server/daily/daily-service";
import { signDailySession, verifyDailySession, type DailySession } from "@/server/daily/session-signing";
import type { SupportedLocale } from "@/domain/types";
import { utcDateKey } from "@/domain/daily-selection";
import { getPrisma } from "@/server/database";
import { getServerEnvironment } from "@/server/env";
import { getServerSession } from "@/server/session";
import { errorCategory } from "@/server/operations/errors";
import { logger } from "@/server/operations/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("start"), locale: z.enum(["tr", "en"]), mode: z.enum(["official", "practice"]) }),
  z.object({ operation: z.literal("submit"), locale: z.enum(["tr", "en"]), guess: z.string().max(80) }),
  z.object({ operation: z.literal("reveal"), locale: z.enum(["tr", "en"]) }),
  z.object({ operation: z.literal("expire"), locale: z.enum(["tr", "en"]) }),
  z.object({ operation: z.literal("advance"), locale: z.enum(["tr", "en"]) }),
]);

function cookieName(locale: SupportedLocale) {
  return `wordx_daily_${locale}`;
}

function service(request: NextRequest) {
  const testClockEnabled = process.env.NODE_ENV !== "production" && process.env.WORDX_ENABLE_TEST_CLOCK === "1";
  const testNow = testClockEnabled ? request.headers.get("x-wordx-test-now") : null;
  return new DailyService(new ContentPackWordRepository(), () => testNow ? new Date(testNow) : new Date());
}

async function currentSession(locale: SupportedLocale): Promise<DailySession | null> {
  const token = (await cookies()).get(cookieName(locale))?.value;
  return token ? verifyDailySession(token) : null;
}

async function optionalUserId(request: NextRequest): Promise<string | null> {
  if (!getServerEnvironment().publicAccountsEnabled) return null;
  try { return (await getServerSession(request.headers))?.user.id ?? null; }
  catch (error) {
    logger.warn({ event: "optional_account_session_unavailable", route: "/api/daily", errorCategory: errorCategory(error), retryable: true });
    return null;
  }
}

function requestDate(request: NextRequest) {
  const testClockEnabled = process.env.NODE_ENV !== "production" && process.env.WORDX_ENABLE_TEST_CLOCK === "1";
  const testNow = testClockEnabled ? request.headers.get("x-wordx-test-now") : null;
  return testNow ? new Date(testNow) : new Date();
}

async function response(locale: SupportedLocale, result: Awaited<ReturnType<DailyService["resume"]>>, userId: string | null) {
  let persistence: "guest" | "saved" | "failed" = userId ? "saved" : "guest";
  let progress = null;
  if (userId && result.state.mode === "official" && result.state.completion) {
    try { await new PrismaDailyProgressRepository(getPrisma(), userId).save(result.state.completion); }
    catch (error) {
      persistence = "failed";
      logger.error({ event: "daily_persistence_failed", route: "/api/daily", errorCategory: errorCategory(error), retryable: true });
    }
  }
  if (userId && persistence !== "failed") {
    try { progress = await new PrismaDailyProgressRepository(getPrisma(), userId).read(locale); }
    catch (error) {
      persistence = "failed";
      logger.error({ event: "daily_progress_read_failed", route: "/api/daily", errorCategory: errorCategory(error), retryable: true });
    }
  }
  const next = NextResponse.json({ state: result.state, persistence, progress });
  next.cookies.set(cookieName(locale), signDailySession(result.session), {
    httpOnly: true,
    sameSite: "lax",
    secure: ["staging", "production"].includes(getServerEnvironment().classification),
    path: "/",
    maxAge: GAME_CONFIG.daily.cookieMaxAgeSeconds,
  });
  return next;
}

export async function GET(request: NextRequest) {
  const localeValue = request.nextUrl.searchParams.get("locale");
  const locale = localeValue === "tr" || localeValue === "en" ? localeValue : null;
  if (!locale) return NextResponse.json({ error: "INVALID_LOCALE" }, { status: 400 });
  try {
    const userId = await optionalUserId(request);
    const session = await currentSession(locale);
    if (!session) {
      const repository = userId ? new PrismaDailyProgressRepository(getPrisma(), userId) : null;
      const [officialComplete, progress] = repository
        ? await Promise.all([repository.hasOfficialCompletion(locale, utcDateKey(requestDate(request))), repository.read(locale)])
        : [false, null];
      return NextResponse.json({ state: null, officialComplete, progress, persistence: userId ? "saved" : "guest" });
    }
    return response(locale, await service(request).resume(session), userId);
  } catch (error) {
    const status = error instanceof DailyServiceError && error.code === "SESSION_EXPIRED" ? 409 : 400;
    return NextResponse.json({ error: error instanceof DailyServiceError ? error.code : "DAILY_UNAVAILABLE" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = requestSchema.parse(await request.json());
    const daily = service(request);
    const session = await currentSession(body.locale);
    const userId = await optionalUserId(request);
    if (body.operation === "start" && body.mode === "official" && userId &&
        await new PrismaDailyProgressRepository(getPrisma(), userId).hasOfficialCompletion(body.locale, utcDateKey(requestDate(request)))) {
      return NextResponse.json({ error: "OFFICIAL_COMPLETE" }, { status: 409 });
    }
    const result = body.operation === "start"
      ? await daily.start(body.locale, body.mode, session)
      : body.operation === "submit"
        ? await daily.submit(required(session), body.guess)
        : body.operation === "reveal"
          ? await daily.reveal(required(session))
          : body.operation === "expire"
            ? await daily.expire(required(session))
            : await daily.advance(required(session));
    return response(body.locale, result, userId);
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    if (error instanceof DailyServiceError) return NextResponse.json({ error: error.code }, { status: error.code === "SESSION_EXPIRED" ? 409 : 400 });
    return NextResponse.json({ error: "DAILY_UNAVAILABLE" }, { status: 500 });
  }
}

function required(session: DailySession | null): DailySession {
  if (!session) throw new DailyServiceError("INVALID_STATE", "No Daily session exists.");
  return session;
}
