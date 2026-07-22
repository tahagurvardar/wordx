import { NextResponse } from "next/server";
import { z } from "zod";
import { AccountLifecycleService } from "@/application/account-lifecycle-service";
import { getAuth } from "@/server/auth";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";

const inputSchema = z.object({ password: z.string().min(1).max(128) }).strict();

export async function POST(request: Request) {
  try {
    const session = await getServerSession(request.headers);
    if (!session) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
    const input = inputSchema.parse(await request.json());
    try { await getAuth().api.verifyPassword({ headers: request.headers, body: { password: input.password } }); }
    catch { return NextResponse.json({ error: "REAUTHENTICATION_FAILED" }, { status: 400 }); }
    await new AccountLifecycleService(getPrisma()).deletePermanently(session.user.id, session.user.email);
    const response = NextResponse.json({ deleted: true });
    const secure = process.env.NODE_ENV === "production" && process.env.WORDX_ALLOW_INSECURE_TEST_COOKIES !== "1";
    for (const name of ["wordx.session_token", "wordx.session_data"]) response.cookies.set(name, "", { httpOnly: true, sameSite: "lax", secure, path: "/", expires: new Date(0), maxAge: 0 });
    return response;
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    return NextResponse.json({ error: "DELETION_FAILED" }, { status: 503 });
  }
}
