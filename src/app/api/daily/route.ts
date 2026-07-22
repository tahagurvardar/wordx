import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { GAME_CONFIG } from "@/config/game";
import { DailyService, DailyServiceError } from "@/server/daily/daily-service";
import { signDailySession, verifyDailySession, type DailySession } from "@/server/daily/session-signing";
import type { SupportedLocale } from "@/domain/types";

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

async function response(locale: SupportedLocale, result: Awaited<ReturnType<DailyService["resume"]>>) {
  const next = NextResponse.json({ state: result.state });
  next.cookies.set(cookieName(locale), signDailySession(result.session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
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
    const session = await currentSession(locale);
    if (!session) return NextResponse.json({ state: null });
    return response(locale, await service(request).resume(session));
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
    const result = body.operation === "start"
      ? await daily.start(body.locale, body.mode, session)
      : body.operation === "submit"
        ? await daily.submit(required(session), body.guess)
        : body.operation === "reveal"
          ? await daily.reveal(required(session))
          : body.operation === "expire"
            ? await daily.expire(required(session))
            : await daily.advance(required(session));
    return response(body.locale, result);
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
