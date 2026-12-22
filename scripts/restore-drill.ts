import { spawn } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
import process from "node:process";
import { performance } from "node:perf_hooks";
import { Client } from "pg";
import { assertDrillDatabaseName, assertDrillPath, assertSafeDrillTarget } from "../src/server/restore-drill-safety";
import { startWindowsPostgres } from "./windows-postgres";
import { commandForSpawn } from "./command";

interface CommandResult {
  code: number;
}

interface LocalServer {
  baseUrl: URL;
  stop(): Promise<void>;
}

function executable(name: string): string {
  const suffix = process.platform === "win32" ? ".exe" : "";
  return process.env.WORDX_POSTGRES_BIN ? path.join(process.env.WORDX_POSTGRES_BIN, `${name}${suffix}`) : name;
}

function run(command: string, args: string[], env = process.env, inherit = true): Promise<CommandResult> {
  const resolved = commandForSpawn(command, args);
  return new Promise((resolve, reject) => {
    const child = spawn(resolved.executable, resolved.args, { stdio: inherit ? "inherit" : "ignore", env, shell: false });
    child.once("error", reject);
    child.once("exit", (code) => resolve({ code: code ?? 1 }));
  });
}

async function required(command: string, args: string[], env = process.env, inherit = true) {
  const result = await run(command, args, env, inherit);
  if (result.code) throw new Error(`${path.basename(command)} exited with code ${result.code}.`);
}

function connectionArgs(url: URL): { args: string[]; env: NodeJS.ProcessEnv } {
  const database = decodeURIComponent(url.pathname.slice(1));
  return {
    args: ["--host", url.hostname, "--port", url.port || "5432", "--username", decodeURIComponent(url.username), "--dbname", database],
    env: { ...process.env, PGPASSWORD: decodeURIComponent(url.password), LC_MESSAGES: "C" },
  };
}

async function availablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not allocate an isolated PostgreSQL port."));
        return;
      }
      server.close((error) => error ? reject(error) : resolve(address.port));
    });
  });
}

async function startLocalServer(runRoot: string): Promise<LocalServer> {
  const initdb = executable("initdb");
  const pgCtl = executable("pg_ctl");
  await required(initdb, ["--version"]);
  await required(pgCtl, ["--version"]);

  const cluster = path.join(runRoot, "cluster");
  const passwordFile = path.join(runRoot, "postgres-password.txt");
  const logFile = path.join(runRoot, "postgres.log");
  const port = await availablePort();
  const user = "wordx_drill";
  const password = "wordx_synthetic_restore_drill_only";
  await writeFile(passwordFile, `${password}\n`, { encoding: "utf8", mode: 0o600 });
  await mkdir(cluster, { mode: 0o700 });
  await required(initdb, [
    `--pgdata=${cluster}`,
    "--auth=scram-sha-256",
    `--username=${user}`,
    `--pwfile=${passwordFile}`,
    "--lc-messages=C",
    "--locale=C",
    "--encoding=UTF8",
  ], { ...process.env, LC_MESSAGES: "C" }, false);
  if (process.platform === "win32") await startWindowsPostgres(pgCtl, cluster, port);
  else await required(pgCtl, ["start", "-D", cluster, "-l", logFile, "-o", `-p ${port} -h 127.0.0.1`, "-w"], { ...process.env, LC_MESSAGES: "C" }, false);
  const baseUrl = new URL(`postgresql://${user}:${password}@127.0.0.1:${port}/postgres`);
  return {
    baseUrl,
    async stop() {
      await run(pgCtl, ["stop", "-D", cluster, "-m", "fast", "-w"], { ...process.env, LC_MESSAGES: "C" }, false);
    },
  };
}

async function insertSyntheticData(client: Client) {
  await client.query("BEGIN");
  try {
    await client.query(`INSERT INTO "User" (id,name,email,"emailVerified",role,"createdAt","updatedAt") VALUES ('drill-user','Restore Drill','restore-drill@example.invalid',true,'USER',NOW(),NOW())`);
    await client.query(`INSERT INTO "Account" (id,"accountId","providerId","userId",password,"createdAt","updatedAt") VALUES ('drill-account','restore-drill@example.invalid','credential','drill-user','synthetic-not-a-real-hash',NOW(),NOW())`);
    await client.query(`INSERT INTO "Session" (id,"expiresAt",token,"createdAt","updatedAt","userId") VALUES ('drill-session',NOW()+INTERVAL '1 hour','synthetic-drill-token',NOW(),NOW(),'drill-user')`);
    await client.query(`INSERT INTO "Verification" (id,identifier,value,"expiresAt","createdAt","updatedAt") VALUES ('drill-verification','restore-drill@example.invalid','synthetic-verification-value',NOW()+INTERVAL '1 hour',NOW(),NOW())`);
    await client.query(`INSERT INTO "ClassicGameResult" (id,"userId","idempotencyKey",language,seed,score,"startedAt","completedAt","durationMs","correctCount","timedOutCount","failedRiskCount","incorrectCount","revealCount","freezeUsed","riskAttemptCount","riskCorrectCount","bestCombo","rulesVersion","contentVersion") VALUES ('drill-classic','drill-user','drill-classic-key','EN','drill-seed',100,NOW()-INTERVAL '1 minute',NOW(),60000,1,0,0,0,0,false,0,0,1,'classic-v1','fixture-v1')`);
    await client.query(`INSERT INTO "DailyAttempt" (id,"userId","idempotencyKey",date,language,"challengeNumber","challengeVersion","rulesVersion","contentVersion",source,score,"correctCount","timedOutCount","incorrectCount","revealCount","revealRound","bestCombo","averageCorrectMs","completedAt") VALUES ('drill-daily','drill-user','drill-daily-key',DATE '2026-07-23','EN',1,'daily-v1','daily-rules-v1','daily-v1','SERVER_PLAY',120,1,0,0,0,NULL,1,1000,NOW())`);
    await client.query(`INSERT INTO "ProgressionLedgerEntry" (id,"userId","sourceType","sourceId","xpAmount",reason) VALUES ('drill-ledger-classic','drill-user','CLASSIC','drill-classic',10,'CLASSIC_COMPLETION'),('drill-ledger-daily','drill-user','DAILY_CHALLENGE','drill-daily',20,'DAILY_COMPLETION')`);
    await client.query(`INSERT INTO "EmailDeliveryEvent" (id,"providerEventId","providerMessageId","eventType",purpose,"userId","occurredAt","sanitizedFailureCategory") VALUES ('drill-email-event','drill-provider-event','drill-provider-message','email.delivered','verification','drill-user',NOW(),NULL)`);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

async function verifyRestoredData(client: Client) {
  const counts = await client.query<{
    users: string; accounts: string; sessions: string; verifications: string;
    classic: string; daily: string; ledger: string; email_events: string;
  }>(`SELECT
    (SELECT COUNT(*) FROM "User") users,
    (SELECT COUNT(*) FROM "Account") accounts,
    (SELECT COUNT(*) FROM "Session") sessions,
    (SELECT COUNT(*) FROM "Verification") verifications,
    (SELECT COUNT(*) FROM "ClassicGameResult") classic,
    (SELECT COUNT(*) FROM "DailyAttempt") daily,
    (SELECT COUNT(*) FROM "ProgressionLedgerEntry") ledger,
    (SELECT COUNT(*) FROM "EmailDeliveryEvent") email_events`);
  const expected = { users: "1", accounts: "1", sessions: "1", verifications: "1", classic: "1", daily: "1", ledger: "2", email_events: "1" };
  const row = counts.rows[0];
  if (!row || Object.entries(expected).some(([key, value]) => row[key as keyof typeof row] !== value)) throw new Error("Restored critical row counts did not match.");

  const ownership = await client.query(`SELECT 1
    FROM "User" u
    JOIN "Account" a ON a."userId"=u.id
    JOIN "ClassicGameResult" c ON c."userId"=u.id
    JOIN "DailyAttempt" d ON d."userId"=u.id
    JOIN "ProgressionLedgerEntry" p ON p."userId"=u.id
    JOIN "EmailDeliveryEvent" e ON e."userId"=u.id
    WHERE u.id='drill-user'`);
  if (ownership.rowCount !== 2) throw new Error("Restored ownership relations did not match.");

  const dailyDuplicate = await client.query(`INSERT INTO "DailyAttempt" (id,"userId","idempotencyKey",date,language,"challengeNumber","challengeVersion","rulesVersion","contentVersion",source,score,"correctCount","timedOutCount","incorrectCount","revealCount","bestCombo","completedAt")
    SELECT 'drill-daily-duplicate','drill-user','drill-daily-duplicate-key',date,language,"challengeNumber","challengeVersion","rulesVersion","contentVersion",source,score,"correctCount","timedOutCount","incorrectCount","revealCount","bestCombo","completedAt"
    FROM "DailyAttempt" WHERE id='drill-daily' ON CONFLICT DO NOTHING RETURNING id`);
  const progressionDuplicate = await client.query(`INSERT INTO "ProgressionLedgerEntry" (id,"userId","sourceType","sourceId","xpAmount",reason)
    SELECT 'drill-ledger-duplicate',"userId","sourceType","sourceId","xpAmount",reason FROM "ProgressionLedgerEntry" WHERE id='drill-ledger-classic'
    ON CONFLICT DO NOTHING RETURNING id`);
  if (dailyDuplicate.rowCount !== 0 || progressionDuplicate.rowCount !== 0) throw new Error("Restored uniqueness constraints were not enforced.");

  await client.query("BEGIN");
  try {
    await client.query(`INSERT INTO "User" (id,name,email,"createdAt","updatedAt") VALUES ('drill-fk-user','FK Drill','restore-fk@example.invalid',NOW(),NOW())`);
    await client.query(`INSERT INTO "Account" (id,"accountId","providerId","userId","createdAt","updatedAt") VALUES ('drill-fk-account','restore-fk@example.invalid','credential','drill-fk-user',NOW(),NOW())`);
    await client.query(`INSERT INTO "EmailDeliveryEvent" (id,"providerEventId","providerMessageId","eventType","userId","occurredAt") VALUES ('drill-fk-event','drill-fk-provider-event','drill-fk-message','email.sent','drill-fk-user',NOW())`);
    await client.query(`DELETE FROM "User" WHERE id='drill-fk-user'`);
    const cascade = await client.query(`SELECT COUNT(*) count FROM "Account" WHERE id='drill-fk-account'`);
    const setNull = await client.query(`SELECT "userId" FROM "EmailDeliveryEvent" WHERE id='drill-fk-event'`);
    if (cascade.rows[0]?.count !== "0" || setNull.rows[0]?.userId !== null) throw new Error("Restored foreign-key behavior did not match.");
  } finally {
    await client.query("ROLLBACK");
  }
  return expected;
}

async function main() {
  const drillRoot = path.resolve(".wordx-postgres", "restore-drill");
  const runRoot = path.join(drillRoot, `run-${Date.now()}-${process.pid}`);
  assertDrillPath(drillRoot, runRoot);
  await mkdir(runRoot, { recursive: true });

  let localServer: LocalServer | undefined;
  const configured = process.env.WORDX_RESTORE_DRILL_DATABASE_URL ?? process.env.DATABASE_URL;
  try {
    localServer = configured ? undefined : await startLocalServer(runRoot);
    const base = configured ? new URL(configured) : localServer!.baseUrl;
    assertSafeDrillTarget(base, process.env.WORDX_RESTORE_DRILL_EXTERNAL);

    const pgDump = executable("pg_dump");
    const pgRestore = executable("pg_restore");
    await required(pgDump, ["--version"]);
    await required(pgRestore, ["--version"]);

    const suffix = `${Date.now()}_${process.pid}`;
    const sourceName = `wordx_restore_drill_source_${suffix}`;
    const targetName = `wordx_restore_drill_target_${suffix}`;
    assertDrillDatabaseName(sourceName);
    assertDrillDatabaseName(targetName);
    const adminUrl = new URL(base); adminUrl.pathname = "/postgres"; adminUrl.search = "";
    const sourceUrl = new URL(base); sourceUrl.pathname = `/${sourceName}`; sourceUrl.search = "";
    const targetUrl = new URL(base); targetUrl.pathname = `/${targetName}`; targetUrl.search = "";
    const dump = path.join(runRoot, `drill-${suffix}.dump`);

    const admin = new Client({ connectionString: adminUrl.toString() });
    await admin.connect();
    let sourceCreated = false;
    let targetCreated = false;
    try {
      await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(sourceName)}`); sourceCreated = true;
      await required("npx", ["prisma", "migrate", "deploy"], { ...process.env, DATABASE_URL: sourceUrl.toString(), WORDX_ENVIRONMENT: "test" });
      const source = new Client({ connectionString: sourceUrl.toString() });
      await source.connect();
      try { await insertSyntheticData(source); } finally { await source.end(); }

      const dumpConnection = connectionArgs(sourceUrl);
      const backupStarted = performance.now();
      await required(pgDump, ["--format=custom", "--no-owner", `--file=${dump}`, ...dumpConnection.args], dumpConnection.env);
      const backupMilliseconds = Math.round(performance.now() - backupStarted);

      await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(targetName)}`); targetCreated = true;
      const restoreConnection = connectionArgs(targetUrl);
      const restoreStarted = performance.now();
      await required(pgRestore, ["--no-owner", "--exit-on-error", ...restoreConnection.args, dump], restoreConnection.env);
      const restoreMilliseconds = Math.round(performance.now() - restoreStarted);

      const target = new Client({ connectionString: targetUrl.toString() });
      await target.connect();
      let counts: Awaited<ReturnType<typeof verifyRestoredData>>;
      try { counts = await verifyRestoredData(target); } finally { await target.end(); }
      process.stdout.write(`[restore-drill] PASS backup_ms=${backupMilliseconds} restore_ms=${restoreMilliseconds} counts=${JSON.stringify(counts)}\n`);
    } finally {
      if (targetCreated) {
        await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1`, [targetName]);
        await admin.query(`DROP DATABASE ${admin.escapeIdentifier(targetName)}`);
      }
      if (sourceCreated) {
        await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1`, [sourceName]);
        await admin.query(`DROP DATABASE ${admin.escapeIdentifier(sourceName)}`);
      }
      await admin.end();
    }
  } finally {
    await localServer?.stop();
    assertDrillPath(drillRoot, runRoot);
    await rm(runRoot, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`[restore-drill] ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
