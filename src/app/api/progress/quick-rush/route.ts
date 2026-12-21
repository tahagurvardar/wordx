import { boundedJson, RequestError } from "@/server/request";
import { DatabaseRateLimiter, sensitiveRateLimitKey } from "@/server/rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { GameResultService, ResultValidationError } from "@/application/game-result-service";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { errorCategory } from "@/server/operations/errors";
import { logger } from "@/server/operations/logger";
import { accountsUnavailableResponse, publicAccountsEnabled } from "@/server/public-accounts";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!publicAccountsEnabled()) return accountsUnavailableResponse();
  try {
    const session = await getServerSession(request.headers);
    if (!session) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
    const limit = await new DatabaseRateLimiter(getPrisma()).consume(sensitiveRateLimitKey("progress/quick-rush", session.user.id), 20, 60);
    if (!limit.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
    const result = await new GameResultService(getPrisma()).saveQuickRush(session.user.id, await boundedJson(request, 110000));
    return NextResponse.json({ saved: true, verified: false, id: result.id });
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: error.status });
    if (error instanceof ResultValidationError || error instanceof SyntaxError || error instanceof z.ZodError) return NextResponse.json({ error: "INVALID_RESULT" }, { status: 400 });
    logger.error({ event: "quick_rush_persistence_failed", route: "/api/progress/quick-rush", errorCategory: errorCategory(error), retryable: true });
    return NextResponse.json({ error: "PERSISTENCE_UNAVAILABLE" }, { status: 503 });
  }
}
