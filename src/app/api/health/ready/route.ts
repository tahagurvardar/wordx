import { checkReadiness } from "@/server/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const result = await checkReadiness();
  return Response.json(result, { status: result.status === "ready" ? 200 : 503, headers: { "cache-control": "no-store" } });
}
