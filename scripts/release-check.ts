import { spawn } from "node:child_process";
import process from "node:process";
import { assertReleaseNodeVersion } from "../src/server/release-runtime";
import { commandForSpawn } from "./command";

const schemaEnvironment = { DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://wordx_preflight:placeholder@127.0.0.1:5432/wordx_release_check?schema=public" };
const steps: { name: string; command: string; args: string[]; enabled?: boolean; category: "required" | "enabled-local"; env?: NodeJS.ProcessEnv }[] = [
  { name: "lockfile integrity", command: "npm", args: ["ci", "--dry-run", "--ignore-scripts"], category: "required" },
  { name: "environment template", command: "npm", args: ["run", "env:validate"], category: "required" },
  { name: "content", command: "npm", args: ["run", "content:validate"], category: "required" },
  { name: "Prisma formatting", command: "npm", args: ["run", "prisma:format:check"], category: "required" },
  { name: "Prisma validation", command: "npm", args: ["run", "prisma:validate"], category: "required", env: { ...process.env, ...schemaEnvironment } },
  { name: "migration preflight", command: "npm", args: ["run", "migration:preflight"], category: "required" },
  { name: "lint", command: "npm", args: ["run", "lint"], category: "required" },
  { name: "typecheck", command: "npm", args: ["run", "typecheck"], category: "required" },
  { name: "unit/component tests", command: "npm", args: ["test"], category: "required" },
  { name: "PostgreSQL integration", command: "npm", args: ["run", "test:integration"], category: "enabled-local", enabled: process.env.WORDX_RELEASE_POSTGRES === "1" },
  { name: "production build", command: "npm", args: ["run", "build"], category: "required",
    env: process.env.WORDX_ENVIRONMENT ? process.env : { ...process.env, WORDX_ENVIRONMENT: "local", WORDX_PUBLIC_ACCOUNTS_ENABLED: "false" } },
  { name: "browser tests", command: "npm", args: ["run", "test:browser"], category: "enabled-local", enabled: process.env.WORDX_RELEASE_BROWSER === "1" },
  { name: "verification-required signup", command: "npm", args: ["run", "test:browser:verification"], category: "enabled-local", enabled: process.env.WORDX_RELEASE_BROWSER === "1" },
  { name: "secret scan", command: "npm", args: ["run", "secret:scan"], category: "required" },
  { name: "generated artifacts", command: "npm", args: ["run", "artifacts:check"], category: "required" },
  { name: "diff whitespace", command: "git", args: ["diff", "--check"], category: "required" },
  { name: "dependency audit", command: "npm", args: ["audit", "--audit-level=high"], category: "required" },
  { name: "restore drill", command: "npm", args: ["run", "restore:drill"], category: "enabled-local", enabled: process.env.WORDX_RELEASE_RESTORE === "1" },
];

function run(command: string, args: string[], env = process.env) {
  const resolved = commandForSpawn(command, args);
  return new Promise<number>((resolve, reject) => { const child = spawn(resolved.executable, resolved.args, { stdio: "inherit", env, shell: false }); child.once("error", reject); child.once("exit", (code) => resolve(code ?? 1)); });
}
async function main() {
  assertReleaseNodeVersion();
  process.stdout.write(`[release:check] Node ${process.versions.node}; required checks always run, isolated PostgreSQL/browser/restore checks require explicit enablement\n`);
  for (const step of steps) {
    if (step.enabled === false) { process.stdout.write(`[release:check] OPTIONAL ${step.name}: not enabled\n`); continue; }
    process.stdout.write(`[release:check] START ${step.category} ${step.name}\n`);
    if (await run(step.command, step.args, step.env)) throw new Error(`${step.name} failed.`);
    process.stdout.write(`[release:check] PASS ${step.name}\n`);
  }
  process.stdout.write("[release:check] all required local checks passed; no deployment performed\n");
}
main().catch((error: unknown) => { process.stderr.write(`[release:check] ${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
