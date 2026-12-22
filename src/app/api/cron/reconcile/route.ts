import { ProgressionService } from "@/application/progression-service";
import { getPrisma } from "@/server/database";
import { encodeCronCursor, runCron } from "@/server/cron-route";
import { metrics } from "@/server/operations/metrics";

const MAX_LEDGER_REPAIRS = 50;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  return runCron("reconcile", request, async ({ batchSize, cursor, dryRun }) => {
    const prisma = getPrisma();
    const users = await prisma.user.findMany({
      where: cursor ? { id: { gt: cursor } } : undefined,
      orderBy: { id: "asc" }, take: batchSize + 1, select: { id: true },
    });
    const hasMore = users.length > batchSize;
    if (hasMore) users.pop();
    const progression = new ProgressionService(prisma);
    let inconsistent = 0;
    let remaining = MAX_LEDGER_REPAIRS;
    let deferredRepairs = 0;
    for (const user of users) {
      const { before, plannedRepairs } = await progression.rebuild(user.id, !dryRun, remaining);
      remaining -= plannedRepairs;
      deferredRepairs += before.missingSources.length - plannedRepairs;
      if (before.missingSources.length || before.missingAchievements.length || before.orphanLedgerEntryIds.length) inconsistent++;
    }
    metrics().increment("progression_reconciliation", { result: inconsistent ? "inconsistent" : "consistent" });
    const nextCursor = hasMore ? await encodeCronCursor(users[users.length - 1].id) : null;
    return { dryRun, processed: users.length, inconsistent, deferredRepairs, nextCursor, hasMore };
  });
}
