import process from "node:process";
import { z } from "zod";
import { ProgressionService } from "../src/application/progression-service";
import { getPrisma } from "../src/server/database";

const args = process.argv.slice(2);
const userValue = args.find((value) => value.startsWith("--user="))?.slice(7);
const apply = args.includes("--apply");
const parsed = z.string().regex(/^[A-Za-z0-9_-]{10,100}$/).safeParse(userValue);
if (!parsed.success) throw new Error("A valid --user=<user-id> is required.");
if (process.env.NODE_ENV === "production" && process.env.WORDX_PROGRESSION_REBUILD_PRODUCTION !== "I_UNDERSTAND") {
  throw new Error("Production rebuild requires WORDX_PROGRESSION_REBUILD_PRODUCTION=I_UNDERSTAND.");
}

async function main() {
  const prisma = getPrisma();
  try {
    const user = await prisma.user.findUnique({ where: { id: parsed.data }, select: { id: true } });
    if (!user) throw new Error("User was not found.");
    const result = await new ProgressionService(prisma).rebuild(user.id, apply);
    process.stdout.write(`${JSON.stringify({ mode: apply ? "apply" : "dry-run", trustedResults: result.before.trustedResults,
      ledgerEntries: result.before.ledgerEntries, missingEntries: result.before.missingSources.length,
      missingAchievements: result.before.missingAchievements.length, orphanEntries: result.before.orphanLedgerEntryIds.length,
      remainingMissingEntries: result.after.missingSources.length, remainingMissingAchievements: result.after.missingAchievements.length })}\n`);
  } finally { await prisma.$disconnect(); }
}
main().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
