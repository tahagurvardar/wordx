import { NextResponse } from "next/server";
import { PrivacyService } from "@/application/privacy-service";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { DatabaseRateLimiter, sensitiveRateLimitKey } from "@/server/rate-limit";
import { accountsUnavailableResponse, publicAccountsEnabled } from "@/server/public-accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!publicAccountsEnabled()) return accountsUnavailableResponse();
  try {
    const session = await getServerSession(request.headers);
    if (!session) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401, headers: { "cache-control": "no-store" } });
    const limit = await new DatabaseRateLimiter(getPrisma()).consume(sensitiveRateLimitKey("account-export", session.user.id), 5, 3_600);
    if (!limit.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "cache-control": "no-store", "retry-after": String(limit.retryAfterSeconds) } });
    const now = new Date();
    const document = await new PrivacyService(getPrisma()).exportForUser(session.user.id, now);
    return new NextResponse(JSON.stringify(document, null, 2), { status: 200, headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="wordx-account-export-${now.toISOString().slice(0, 10)}.json"`,
      "cache-control": "no-store, private, max-age=0",
      pragma: "no-cache",
    } });
  } catch {
    return NextResponse.json({ error: "EXPORT_FAILED" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
