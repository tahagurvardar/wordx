import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { Client } from "pg";
import { startWindowsPostgres } from "./windows-postgres";
import { commandForSpawn } from "./command";

const rawArgs = process.argv.slice(2);
const skipAutomaticMigrations = rawArgs[0] === "--without-migrations";
const args = skipAutomaticMigrations ? rawArgs.slice(1) : rawArgs;
if (args.length === 0) throw new Error("Pass a command to run against isolated PostgreSQL.");

const workspaceDir = process.cwd();
const isolatedRoot = path.resolve(".wordx-postgres");
const runId = `${process.pid}-${randomUUID()}`;
const databaseDir = path.join(isolatedRoot, `cluster-${runId}`);
const passwordFile = path.join(isolatedRoot, `password-${runId}.txt`);
const logFile = path.join(isolatedRoot, `postgres-${runId}.log`);
if (!databaseDir.startsWith(isolatedRoot + path.sep)) {
  throw new Error("Refusing to manage PostgreSQL outside the isolated workspace directory.");
}

const port = 55_432;
const user = "wordx_test";
const password = "wordx_test_only";
const database = "wordx_phase4b_test";

async function binaries(): Promise<{ initdb: string; pg_ctl: string }> {
  const platform = process.platform;
  const architecture = process.arch;
  const packageName = platform === "win32" && architecture === "x64"
    ? "@embedded-postgres/windows-x64"
    : platform === "linux" && architecture === "x64"
      ? "@embedded-postgres/linux-x64"
      : platform === "darwin" && architecture === "arm64"
        ? "@embedded-postgres/darwin-arm64"
        : platform === "darwin" && architecture === "x64"
          ? "@embedded-postgres/darwin-x64"
          : null;
  if (!packageName) throw new Error(`Unsupported local PostgreSQL platform: ${platform}/${architecture}.`);
  return import(packageName) as Promise<{ initdb: string; pg_ctl: string }>;
}

function run(command: string, commandArgs: string[], environment: NodeJS.ProcessEnv, inherit = true): Promise<number> {
  const resolved = commandForSpawn(command, commandArgs);
  return new Promise((resolve, reject) => {
    const child = spawn(resolved.executable, resolved.args, {
      cwd: workspaceDir,
      env: environment,
      stdio: inherit ? "inherit" : "ignore",
      shell: false,
    });
    child.once("error", reject);
    child.once("exit", (code) => resolve(code ?? 1));
  });
}

async function required(command: string, commandArgs: string[], environment: NodeJS.ProcessEnv, inherit = true) {
  const code = await run(command, commandArgs, environment, inherit);
  if (code !== 0) throw new Error(`${path.basename(command)} exited with code ${code}.`);
}

async function main() {
  const binary = await binaries();
  const environment = { ...process.env, LC_MESSAGES: "C" };
  let started = false;
  let cleaning = false;
  const cleanup = async () => {
    if (cleaning) return;
    cleaning = true;
    if (started) await required(binary.pg_ctl, ["stop", "-D", databaseDir, "-m", "fast", "-w"], environment, false);
    await rm(databaseDir, { recursive: true, force: true });
    await rm(passwordFile, { force: true });
    await rm(logFile, { force: true });
  };
  const stopForSignal = () => { void cleanup().finally(() => process.exit(0)); };
  process.once("SIGINT", stopForSignal);
  process.once("SIGTERM", stopForSignal);
  await mkdir(isolatedRoot, { recursive: true });
  // A hard-killed previous run (Playwright stops its web server tree on Windows) leaves
  // its pg_ctl-started server detached. Stop and remove only our own stale clusters.
  for (const entry of await readdir(isolatedRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith("cluster-")) continue;
    const stale = path.join(isolatedRoot, entry.name);
    if (existsSync(path.join(stale, "postmaster.pid"))) await run(binary.pg_ctl, ["stop", "-D", stale, "-m", "fast", "-w"], environment, false);
    await rm(stale, { recursive: true, force: true });
    await rm(path.join(isolatedRoot, entry.name.replace(/^cluster-/, "password-") + ".txt"), { force: true });
  }
  await writeFile(passwordFile, `${password}\n`, { encoding: "utf8", mode: 0o600 });
  process.stdout.write(`[isolated-postgres] running: ${args.join(" ")}\n`);
  try {
    // initdb cannot traverse a restricted Windows profile to create its parents.
    await mkdir(databaseDir, { mode: 0o700 });
    await required(binary.initdb, [
      `--pgdata=${databaseDir}`,
      "--auth=scram-sha-256",
      `--username=${user}`,
      `--pwfile=${passwordFile}`,
      "--lc-messages=C",
      "--locale=C",
      "--encoding=UTF8",
    ], environment, false);
    if (process.platform === "win32") await startWindowsPostgres(binary.pg_ctl, databaseDir, port);
    else await required(binary.pg_ctl, ["start", "-D", databaseDir, "-l", logFile, "-o", `-p ${port} -h 127.0.0.1`, "-w"], environment, false);
    started = true;
    const admin = new Client({ host: "127.0.0.1", port, user, password, database: "postgres" });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(database)}`);
    await admin.end();

    const databaseUrl = `postgresql://${user}:${password}@127.0.0.1:${port}/${database}?schema=public`;
    const testEnvironment = {
      ...process.env,
      PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH ?? ""}`,
      DATABASE_URL: databaseUrl,
      WORDX_TEST_DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: "wordx-test-auth-secret-at-least-thirty-two-characters",
      BETTER_AUTH_URL: "http://127.0.0.1:3100",
      WORDX_SESSION_SECRET: "wordx-test-daily-secret-at-least-thirty-two-characters",
      WORDX_ENVIRONMENT: "test",
      WORDX_EMAIL_ADAPTER: "capture",
      WORDX_PUBLIC_URL: "http://127.0.0.1:3100",
      CRON_SECRET: "wordx-test-cron-secret-at-least-thirty-two-characters",
    };
    if (!skipAutomaticMigrations) await required("npx", ["prisma", "migrate", "deploy"], testEnvironment);
    const code = await run(args[0], args.slice(1), testEnvironment);
    if (code !== 0) process.exitCode = code;
  } finally {
    await cleanup();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`[isolated-postgres] failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
