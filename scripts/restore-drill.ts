import { spawn } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { Client } from "pg";

function run(command: string, args: string[], env = process.env) {
  return new Promise<number>((resolve, reject) => {
    const windowsPackageManager = process.platform === "win32" && (command === "npm" || command === "npx");
    const executable = windowsPackageManager ? process.execPath : command;
    const resolvedArgs = windowsPackageManager ? [path.join(path.dirname(process.execPath), `node_modules/npm/bin/${command}-cli.js`), ...args] : args;
    const child = spawn(executable, resolvedArgs, { stdio: "inherit", env, shell: false });
    child.once("error", reject); child.once("exit", (code) => resolve(code ?? 1));
  });
}
async function required(command: string, args: string[], env = process.env) {
  const code = await run(command, args, env);
  if (code) throw new Error(`${command} exited with code ${code}.`);
}

async function main() {
  const configured = process.env.WORDX_RESTORE_DRILL_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!configured) throw new Error("WORDX_RESTORE_DRILL_DATABASE_URL is required; drill not executed.");
  const base = new URL(configured);
  const local = ["localhost", "127.0.0.1", "::1"].includes(base.hostname);
  if (!local && process.env.WORDX_RESTORE_DRILL_EXTERNAL !== "I_UNDERSTAND_ISOLATED_DATABASES") throw new Error("Non-local restore drill requires explicit acknowledgement; drill not executed.");
  await required("pg_dump", ["--version"]);
  await required("pg_restore", ["--version"]);

  const suffix = `${Date.now()}_${process.pid}`;
  const sourceName = `wordx_restore_drill_source_${suffix}`;
  const targetName = `wordx_restore_drill_target_${suffix}`;
  if (!/^wordx_restore_drill_(?:source|target)_\d+_\d+$/.test(sourceName) || !/^wordx_restore_drill_(?:source|target)_\d+_\d+$/.test(targetName)) throw new Error("Unsafe isolated database name.");
  const adminUrl = new URL(base); adminUrl.pathname = "/postgres"; adminUrl.search = "";
  const sourceUrl = new URL(base); sourceUrl.pathname = `/${sourceName}`;
  const targetUrl = new URL(base); targetUrl.pathname = `/${targetName}`;
  const root = path.resolve(".wordx-postgres", "restore-drill");
  const dump = path.join(root, `drill-${suffix}.dump`);
  await mkdir(root, { recursive: true });
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  let sourceCreated = false; let targetCreated = false;
  try {
    await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(sourceName)}`); sourceCreated = true;
    await required("npx", ["prisma", "migrate", "deploy"], { ...process.env, DATABASE_URL: sourceUrl.toString(), WORDX_ENVIRONMENT: "test" });
    const source = new Client({ connectionString: sourceUrl.toString() }); await source.connect();
    await source.query(`INSERT INTO "User" (id,name,email,"emailVerified",role,"createdAt","updatedAt") VALUES ('drill-user','Restore Drill','restore-drill@example.invalid',true,'USER',NOW(),NOW())`);
    await source.query(`INSERT INTO "Account" (id,"accountId","providerId","userId",password,"createdAt","updatedAt") VALUES ('drill-account','restore-drill@example.invalid','credential','drill-user','synthetic-not-a-real-hash',NOW(),NOW())`);
    await source.query(`INSERT INTO "Session" (id,"expiresAt",token,"createdAt","updatedAt","userId") VALUES ('drill-session',NOW()+INTERVAL '1 hour','synthetic-drill-token',NOW(),NOW(),'drill-user')`);
    await source.query(`INSERT INTO "ProgressionLedgerEntry" (id,"userId","sourceType","sourceId","xpAmount",reason,"createdAt") VALUES ('drill-ledger','drill-user','CLASSIC','synthetic-source',10,'CLASSIC_COMPLETION',NOW())`);
    await source.end();
    await required("pg_dump", [`--dbname=${sourceUrl.toString()}`, "--format=custom", "--no-owner", `--file=${dump}`]);
    await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(targetName)}`); targetCreated = true;
    await required("pg_restore", [`--dbname=${targetUrl.toString()}`, "--no-owner", "--exit-on-error", dump]);
    const target = new Client({ connectionString: targetUrl.toString() }); await target.connect();
    const counts = await target.query<{ users: string; accounts: string; sessions: string; ledger: string }>(`SELECT (SELECT COUNT(*) FROM "User") users,(SELECT COUNT(*) FROM "Account") accounts,(SELECT COUNT(*) FROM "Session") sessions,(SELECT COUNT(*) FROM "ProgressionLedgerEntry") ledger`);
    const relation = await target.query(`SELECT 1 FROM "ProgressionLedgerEntry" p JOIN "User" u ON u.id=p."userId" WHERE p.id='drill-ledger'`);
    await target.end();
    const row = counts.rows[0];
    if (!row || row.users !== "1" || row.accounts !== "1" || row.sessions !== "1" || row.ledger !== "1" || relation.rowCount !== 1) throw new Error("Restored data validation failed.");
    process.stdout.write("[restore-drill] logical backup and isolated restore validated with synthetic auth/progression relationships\n");
  } finally {
    if (targetCreated) { await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1`, [targetName]); await admin.query(`DROP DATABASE ${admin.escapeIdentifier(targetName)}`); }
    if (sourceCreated) { await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1`, [sourceName]); await admin.query(`DROP DATABASE ${admin.escapeIdentifier(sourceName)}`); }
    await admin.end();
    await rm(dump, { force: true });
  }
}
main().catch((error: unknown) => { process.stderr.write(`[restore-drill] ${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
