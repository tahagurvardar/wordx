import { NextResponse } from "next/server";
import { z } from "zod";
import { GuestImportService } from "@/application/guest-import-service";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request.headers);
    if (!session) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
    const summary = await new GuestImportService(getPrisma()).import(session.user.id, await request.json());
    return NextResponse.json(summary);
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    console.error("Guest Daily import failed", { kind: error instanceof Error ? error.name : "unknown" });
    return NextResponse.json({ error: "PERSISTENCE_UNAVAILABLE" }, { status: 503 });
  }
}
