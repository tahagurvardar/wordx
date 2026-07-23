import { spawn } from "node:child_process";
import process from "node:process";
import { assertReleaseNodeVersion } from "../src/server/release-runtime";
import { commandForSpawn } from "./command";

async function required(command: string, args: string[], env = process.env) {
  const resolved = commandForSpawn(command, args);
  const code = await new Promise<number>((resolve, reject) => {
    const child = spawn(resolved.executable, resolved.args, { stdio: "inherit", env, shell: false });
    child.once("error", reject);
    child.once("exit", (status) => resolve(status ?? 1));
  });
  if (code) throw new Error(`${command} ${args.join(" ")} exited with code ${code}.`);
}

async function main() {
  assertReleaseNodeVersion();
  process.stdout.write(`[release:full] Node ${process.versions.node}; isolated local validation only\n`);
  await required("npm", ["run", "test:migration-upgrade"]);
  await required("npm", ["run", "db:test:exec", "--", "npm", "run", "progression:rebuild:test"]);
  await required("npm", ["run", "release:check"], {
    ...process.env,
    WORDX_RELEASE_POSTGRES: "1",
    WORDX_RELEASE_BROWSER: "1",
    WORDX_RELEASE_RESTORE: "1",
  });
  process.stdout.write("[release:full] PASS complete Node 22 local release validation; no push or deployment performed\n");
}

main().catch((error: unknown) => {
  process.stderr.write(`[release:full] ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
