import { getPrisma } from "@/server/database";
import { readServerEnvironment } from "@/server/env";
import { metrics } from "@/server/operations/metrics";

export interface ReadinessResult { status: "ready" | "not_ready"; checks: { configuration: "ok" | "failed"; database: "ok" | "failed" | "unused"; schema: "ok" | "failed" | "unused" }; }

async function bounded<T>(operation: Promise<T>, milliseconds: number): Promise<T> {
  return Promise.race([operation, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), milliseconds))]);
}

export async function checkReadiness(): Promise<ReadinessResult> {
  const checks: ReadinessResult["checks"] = { configuration: "ok", database: "failed", schema: "failed" };
  try {
    const env = readServerEnvironment();
    if (!env.publicAccountsEnabled && !env.databaseUrl && env.classification !== "test") {
      return { status: "ready", checks: { configuration: "ok", database: "unused", schema: "unused" } };
    }
  } catch { return { status: "not_ready", checks: { ...checks, configuration: "failed" } }; }
  try {
    const prisma = getPrisma();
    await bounded(prisma.$queryRaw`SELECT 1`, 2_000);
    checks.database = "ok";
    await bounded(prisma.emailDeliveryEvent.count({ take: 1 }), 2_000);
    checks.schema = "ok";
  } catch { /* Public result deliberately omits topology and raw errors. */ }
  const status = Object.values(checks).every((value) => value === "ok") ? "ready" : "not_ready";
  if (status === "not_ready") metrics().increment("readiness_failure");
  return { status, checks };
}

export async function localOperationalDiagnostics() {
  const result = await checkReadiness();
  return { ...result, checkedAt: new Date().toISOString(), environment: readServerEnvironment().classification };
}
