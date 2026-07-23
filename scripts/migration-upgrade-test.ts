import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";

async function main() {
  const url = process.env.WORDX_TEST_DATABASE_URL;
  if (!url) throw new Error("WORDX_TEST_DATABASE_URL is required.");
  const parsed = new URL(url);
  if (!["localhost", "127.0.0.1", "::1"].includes(parsed.hostname) || !parsed.pathname.includes("phase4b_test")) throw new Error("Refusing migration upgrade test outside the isolated test database.");
  const client = new Client({ connectionString: url }); await client.connect();
  try {
    const folders = (await readdir("prisma/migrations", { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    const phase4cIndex = folders.findIndex((name) => name.includes("phase_4c"));
    const phase4b = folders.slice(0, phase4cIndex);
    const releaseCandidate = folders.slice(phase4cIndex);
    if (!phase4b.length || phase4cIndex < 0 || !releaseCandidate.length) throw new Error("Unexpected migration chain.");
    for (const folder of phase4b) await client.query(await readFile(path.join("prisma/migrations", folder, "migration.sql"), "utf8"));
    await client.query(`INSERT INTO "User" (id,name,email,"emailVerified",role,"createdAt","updatedAt") VALUES ('upgrade-user','Upgrade Test','upgrade@example.invalid',false,'USER',NOW(),NOW())`);
    for (const folder of releaseCandidate) await client.query(await readFile(path.join("prisma/migrations", folder, "migration.sql"), "utf8"));
    const user = await client.query(`SELECT id FROM "User" WHERE id='upgrade-user'`);
    const table = await client.query(`SELECT to_regclass('public."EmailDeliveryEvent"') name`);
    const rateLimitIndex = await client.query(`SELECT to_regclass('public."RateLimit_lastRequest_idx"') name`);
    if (user.rowCount !== 1 || !table.rows[0]?.name || !rateLimitIndex.rows[0]?.name) throw new Error("Phase 4B data or release-candidate schema was not preserved.");
    process.stdout.write("[migration-upgrade] Phase 4B schema/data upgraded through the release-candidate migrations without destructive loss\n");
  } finally { await client.end(); }
}
main().catch((error: unknown) => { process.stderr.write(`[migration-upgrade] ${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
