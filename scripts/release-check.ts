import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";

const schemaEnvironment = { DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://wordx_preflight:placeholder@127.0.0.1:5432/wordx_release_check?schema=public" };
const steps: { name: string; command: string; args: string[]; enabled?: boolean; env?: NodeJS.ProcessEnv }[] = [
  { name: "lockfile integrity", command: "npm", args: ["ci", "--dry-run", "--ignore-scripts"] },
  { name: "environment template", command: "npm", args: ["run", "env:validate"] },
  { name: "content", command: "npm", args: ["run", "content:validate"] },
  { name: "Prisma formatting", command: "npm", args: ["run", "prisma:format:check"] },
  { name: "Prisma validation", command: "npm", args: ["run", "prisma:validate"], env: { ...process.env, ...schemaEnvironment } },
  { name: "migration preflight", command: "npm", args: ["run", "migration:preflight"] },
  { name: "lint", command: "npm", args: ["run", "lint"] },
  { name: "typecheck", command: "npm", args: ["run", "typecheck"] },
  { name: "unit/component tests", command: "npm", args: ["test"] },
  { name: "PostgreSQL integration", command: "npm", args: ["run", "test:integration"], enabled: process.env.WORDX_RELEASE_POSTGRES === "1" },
  { name: "production build", command: "npm", args: ["run", "build"] },
  { name: "browser tests", command: "npm", args: ["run", "test:browser"], enabled: process.env.WORDX_RELEASE_BROWSER === "1" },
  { name: "secret scan", command: "npm", args: ["run", "secret:scan"] },
  { name: "generated artifacts", command: "npm", args: ["run", "artifacts:check"] },
  { name: "diff whitespace", command: "git", args: ["diff", "--check"] },
  { name: "dependency audit", command: "npm", args: ["audit", "--audit-level=high"] },
];

function run(command: string, args: string[], env = process.env) {
  const windowsPackageManager = process.platform === "win32" && (command === "npm" || command === "npx");
  const executable = windowsPackageManager ? process.execPath : command;
  const resolvedArgs = windowsPackageManager ? [path.join(path.dirname(process.execPath), `node_modules/npm/bin/${command}-cli.js`), ...args] : args;
  return new Promise<number>((resolve, reject) => { const child = spawn(executable, resolvedArgs, { stdio: "inherit", env, shell: false }); child.once("error", reject); child.once("exit", (code) => resolve(code ?? 1)); });
}
async function main() {
  for (const step of steps) {
    if (step.enabled === false) { process.stdout.write(`[release:check] SKIP ${step.name} (enable explicitly)\n`); continue; }
    process.stdout.write(`[release:check] START ${step.name}\n`);
    if (await run(step.command, step.args, step.env)) throw new Error(`${step.name} failed.`);
    process.stdout.write(`[release:check] PASS ${step.name}\n`);
  }
  process.stdout.write("[release:check] all required local checks passed; no deployment performed\n");
}
main().catch((error: unknown) => { process.stderr.write(`[release:check] ${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
