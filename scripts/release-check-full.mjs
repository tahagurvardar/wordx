import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";

const npmCli = process.env.npm_execpath
  ?? path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");

function assertNode22(version = process.versions.node) {
  if (Number.parseInt(version.split(".")[0] ?? "", 10) !== 22) {
    throw new Error(`Full release validation requires Node.js 22.x; received ${version}.`);
  }
}

async function run(executable, args) {
  const code = await new Promise((resolve, reject) => {
    const child = spawn(executable, args, { stdio: "inherit", env: process.env, shell: false });
    child.once("error", reject);
    child.once("exit", (status) => resolve(status ?? 1));
  });
  if (code) throw new Error(`${path.basename(executable)} exited with code ${code}.`);
}

async function main() {
  assertNode22();
  await run(process.execPath, [npmCli, "ci"]);
  await run(process.execPath, [path.resolve("node_modules/tsx/dist/cli.mjs"), path.resolve("scripts/release-check-full.ts")]);
}

main().catch((error) => {
  process.stderr.write(`[release:full] ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
