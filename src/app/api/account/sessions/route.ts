import { boundedJson, RequestError } from "@/server/request";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuth } from "@/server/auth";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { DatabaseRateLimiter, sensitiveRateLimitKey } from "@/server/rate-limit";
import { accountsUnavailableResponse, publicAccountsEnabled } from "@/server/public-accounts";

const inputSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("revoke"), sessionId: z.string().min(1).max(200) }).strict(),
  z.object({ action: z.literal("revokeOthers") }).strict(),
]);

export async function POST(request: Request) {
  if (!publicAccountsEnabled()) return accountsUnavailableResponse();
  try {
    const session = await getServerSession(request.headers);
    if (!session) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
    const limit = await new DatabaseRateLimiter(getPrisma()).consume(sensitiveRateLimitKey("session-revocation", session.user.id), 10, 300);
    if (!limit.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
    const input = inputSchema.parse(await boundedJson(request, 2048));
    if (input.action === "revokeOthers") {
      await getAuth().api.revokeOtherSessions({ headers: request.headers });
      return NextResponse.json({ revoked: true });
    }
    if (input.sessionId === session.session.id) return NextResponse.json({ error: "CURRENT_SESSION" }, { status: 400 });
    const target = await getPrisma().session.findFirst({ where: { id: input.sessionId, userId: session.user.id }, select: { token: true } });
    if (target) await getAuth().api.revokeSession({ headers: request.headers, body: { token: target.token } });
    return NextResponse.json({ revoked: true });
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: error.status });
    if (error instanceof z.ZodError || error instanceof SyntaxError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    return NextResponse.json({ error: "SESSION_ACTION_FAILED" }, { status: 503 });
  }
}
