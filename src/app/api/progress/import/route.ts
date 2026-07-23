import { NextResponse } from "next/server";
import { z } from "zod";
import { GuestImportService } from "@/application/guest-import-service";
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
    const summary = await new GuestImportService(getPrisma()).import(session.user.id, await request.json());
    return NextResponse.json(summary);
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    logger.error({ event: "guest_daily_import_failed", route: "/api/progress/import", errorCategory: errorCategory(error), retryable: true });
    return NextResponse.json({ error: "PERSISTENCE_UNAVAILABLE" }, { status: 503 });
  }
}
