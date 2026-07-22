import { z } from "zod";
import { MaintenanceService } from "@/application/maintenance-service";
import { getPrisma } from "@/server/database";
import { isAuthorizedCronRequest } from "@/server/cron-auth";

const querySchema = z.object({ dryRun: z.enum(["true", "false"]).default("true"), batchSize: z.coerce.number().int().min(1).max(500).default(100) });
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) return Response.json({ status: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  const url = new URL(request.url);
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return Response.json({ status: "invalid" }, { status: 400, headers: { "cache-control": "no-store" } });
  const result = await new MaintenanceService(getPrisma()).cleanup({ dryRun: parsed.data.dryRun === "true", batchSize: parsed.data.batchSize });
  return Response.json({ status: "ok", ...result }, { headers: { "cache-control": "no-store" } });
}
