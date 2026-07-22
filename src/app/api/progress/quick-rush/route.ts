import { NextResponse } from "next/server";
import { z } from "zod";
import { GameResultService, ResultValidationError } from "@/application/game-result-service";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request.headers);
    if (!session) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
    const result = await new GameResultService(getPrisma()).saveQuickRush(session.user.id, await request.json());
    return NextResponse.json({ saved: true, id: result.id });
  } catch (error) {
    if (error instanceof ResultValidationError || error instanceof SyntaxError || error instanceof z.ZodError) return NextResponse.json({ error: "INVALID_RESULT" }, { status: 400 });
    console.error("Quick Rush persistence failed", { kind: error instanceof Error ? error.name : "unknown" });
    return NextResponse.json({ error: "PERSISTENCE_UNAVAILABLE" }, { status: 503 });
  }
}
