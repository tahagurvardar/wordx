export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({ status: "live" }, { status: 200, headers: { "cache-control": "no-store" } });
}
