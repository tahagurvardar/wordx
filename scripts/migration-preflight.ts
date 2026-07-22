import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { readServerEnvironment } from "../src/server/env";

function run(command: string, args: string[]) {
  return new Promise<number>((resolve, reject) => {
    const windowsPackageManager = process.platform === "win32" && (command === "npm" || command === "npx");
    const executable = windowsPackageManager ? process.execPath : command;
    const resolvedArgs = windowsPackageManager ? [path.join(path.dirname(process.execPath), `node_modules/npm/bin/${command}-cli.js`), ...args] : args;
    const child = spawn(executable, resolvedArgs, { stdio: "inherit", shell: false });
    child.once("error", reject); child.once("exit", (code) => resolve(code ?? 1));
  });
}

async function main() {
  const environment = readServerEnvironment();
  const value = environment.databaseUrl;
  if (!value) {
    process.stdout.write(`[migration-preflight] environment=${environment.classification} host=not-configured status=not-queried pending=unknown\n`);
    return;
  }
  const url = new URL(value);
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  const safeToQuery = localHost || environment.classification === "test" || process.env.WORDX_MIGRATION_PREFLIGHT_EXTERNAL === "I_UNDERSTAND_READ_ONLY";
  process.stdout.write(`[migration-preflight] environment=${environment.classification} host=${url.hostname} database=${url.pathname.slice(1) || "unknown"} credentials=redacted\n`);
  if ((environment.classification === "production" || environment.classification === "staging") && localHost) throw new Error("Dangerous environment mismatch: production-like classification points to localhost.");
  if (!safeToQuery) { process.stdout.write("[migration-preflight] status=not-queried pending=unknown; external read-only acknowledgement required\n"); return; }
  const code = await run("npx", ["prisma", "migrate", "status"]);
  if (code !== 0) throw new Error("Migration status check failed or migrations are pending/failed.");
}
main().catch((error: unknown) => { process.stderr.write(`[migration-preflight] ${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
