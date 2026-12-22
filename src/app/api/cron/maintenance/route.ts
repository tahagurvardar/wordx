import { MaintenanceService } from "@/application/maintenance-service";
import { getPrisma } from "@/server/database";
import { runCron } from "@/server/cron-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  return runCron("maintenance", request, ({ dryRun, batchSize }) =>
    new MaintenanceService(getPrisma()).cleanup({ dryRun, batchSize }));
}
