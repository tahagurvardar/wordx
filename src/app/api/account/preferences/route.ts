import { boundedJson, RequestError } from "@/server/request";
import { DatabaseRateLimiter, sensitiveRateLimitKey } from "@/server/rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { accountsUnavailableResponse, publicAccountsEnabled } from "@/server/public-accounts";

const inputSchema = z.object({ preferredLocale: z.enum(["tr", "en"]) }).strict();

export async function POST(request: Request) {
  if (!publicAccountsEnabled()) return accountsUnavailableResponse();
  try {
    const session = await getServerSession(request.headers);
    if (!session) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
    const limit = await new DatabaseRateLimiter(getPrisma()).consume(sensitiveRateLimitKey("account/preferences", session.user.id), 20, 60);
    if (!limit.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
    const input = inputSchema.parse(await boundedJson(request, 512));
    await getPrisma().user.update({ where: { id: session.user.id }, data: { preferredLocale: input.preferredLocale === "tr" ? "TR" : "EN" } });
    return NextResponse.json({ saved: true });
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: error.status });
    if (error instanceof z.ZodError || error instanceof SyntaxError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    return NextResponse.json({ error: "PERSISTENCE_UNAVAILABLE" }, { status: 503 });
  }
}
