import { z } from "zod";
import { ProgressionService } from "@/application/progression-service";
import { getPrisma } from "@/server/database";
import { isAuthorizedCronRequest } from "@/server/cron-auth";
import { metrics } from "@/server/operations/metrics";

const querySchema = z.object({ cursor: z.string().max(100).optional(), dryRun: z.enum(["true", "false"]).default("true"), batchSize: z.coerce.number().int().min(1).max(50).default(10) });
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) return Response.json({ status: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return Response.json({ status: "invalid" }, { status: 400, headers: { "cache-control": "no-store" } });
  const prisma = getPrisma();
  const users = await prisma.user.findMany({ where: parsed.data.cursor ? { id: { gt: parsed.data.cursor } } : undefined, orderBy: { id: "asc" }, take: parsed.data.batchSize, select: { id: true } });
  const progression = new ProgressionService(prisma);
  let inconsistent = 0;
  for (const user of users) {
    const result = await progression.rebuild(user.id, parsed.data.dryRun !== "false" ? false : true);
    if (result.before.missingSources.length || result.before.missingAchievements.length || result.before.orphanLedgerEntryIds.length) inconsistent += 1;
  }
  metrics().increment("progression_reconciliation", { result: inconsistent ? "inconsistent" : "consistent" });
  return Response.json({ status: "ok", dryRun: parsed.data.dryRun !== "false", processed: users.length, inconsistent, nextCursor: users.at(-1)?.id ?? null, hasMore: users.length === parsed.data.batchSize }, { headers: { "cache-control": "no-store" } });
}
