import { z } from "zod";
import { PlayConflict, PlayService } from "@/application/play-service";
import { getServerEnvironment } from "@/server/env";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { publicAccountsEnabled, accountsUnavailableResponse } from "@/server/public-accounts";
import { boundedJson, RequestError } from "@/server/request";
import { DatabaseRateLimiter, sensitiveRateLimitKey } from "@/server/rate-limit";
import { logger } from "@/server/operations/logger";

const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "cache-control": "no-store, private" } });

export async function POST(request: Request) {
  if (!publicAccountsEnabled()) return accountsUnavailableResponse();
  try {
    const session = await getServerSession(request.headers);
    if (!session) return reply({ error: "AUTH_REQUIRED" }, 401);
    const userId = session.user.id;
    const db = getPrisma();
    const quota = await new DatabaseRateLimiter(db).consume(sensitiveRateLimitKey("play", userId), 180, 60);
    if (!quota.allowed) return reply({ error: "RATE_LIMITED" }, 429);
    return reply(await new PlayService(db, Date.now, getServerEnvironment().contentPreview).execute(userId, await boundedJson(request)));
  } catch (error) {
    if (error instanceof RequestError) return reply({ error: "INVALID_REQUEST" }, error.status);
    if (error instanceof z.ZodError) return reply({ error: "INVALID_ACTION" }, 400);
    if (error instanceof PlayConflict) return reply({ error: "SESSION_CONFLICT" }, 409);
    logger.error({ event: "play_unavailable", route: "/api/play", retryable: true });
    return reply({ error: "PLAY_UNAVAILABLE" }, 503);
  }
}
