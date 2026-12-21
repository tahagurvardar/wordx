import { boundedJson, RequestError } from "@/server/request";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AccountLifecycleService } from "@/application/account-lifecycle-service";
import { getAuth } from "@/server/auth";
import { getPrisma } from "@/server/database";
import { getServerEnvironment } from "@/server/env";
import { getServerSession } from "@/server/session";
import { DatabaseRateLimiter, sensitiveRateLimitKey } from "@/server/rate-limit";
import { metrics } from "@/server/operations/metrics";
import { accountsUnavailableResponse, publicAccountsEnabled } from "@/server/public-accounts";

const inputSchema = z.object({ password: z.string().min(1).max(128) }).strict();

export async function POST(request: Request) {
  if (!publicAccountsEnabled()) return accountsUnavailableResponse();
  try {
    const session = await getServerSession(request.headers);
    if (!session) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
    const limit = await new DatabaseRateLimiter(getPrisma()).consume(sensitiveRateLimitKey("account-delete", session.user.id), 5, 900);
    if (!limit.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
    const input = inputSchema.parse(await boundedJson(request, 2048));
    try { await getAuth().api.verifyPassword({ headers: request.headers, body: { password: input.password } }); }
    catch { return NextResponse.json({ error: "REAUTHENTICATION_FAILED" }, { status: 400 }); }
    await new AccountLifecycleService(getPrisma()).deletePermanently(session.user.id, session.user.email);
    metrics().increment("account_deletion", { result: "completed" });
    const response = NextResponse.json({ deleted: true });
    const environment = getServerEnvironment();
    const secure = ["production", "staging"].includes(environment.classification) && !environment.allowInsecureTestCookies;
    for (const name of ["wordx.session_token", "wordx.session_data", "__Secure-wordx.session_token", "__Secure-wordx.session_data"]) response.cookies.set(name, "", { httpOnly: true, sameSite: "lax", secure, path: "/", expires: new Date(0), maxAge: 0 });
    return response;
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: error.status });
    if (error instanceof z.ZodError || error instanceof SyntaxError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    return NextResponse.json({ error: "DELETION_FAILED" }, { status: 503 });
  }
}
