import { spawn } from "node:child_process";
import process from "node:process";
import { getPrisma } from "../src/server/database";

async function main() {
  const prisma = getPrisma();
  const user = await prisma.user.create({ data: { name: "Rebuild Smoke Test", email: `rebuild-${Date.now()}@example.test` } });
  try {
    const code = await new Promise<number>((resolve, reject) => {
      const child = spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/progression-rebuild.ts", `--user=${user.id}`, "--dry-run"], { cwd: process.cwd(), env: { ...process.env, NODE_ENV: "test" }, stdio: "inherit", shell: false });
      child.once("error", reject); child.once("exit", (value) => resolve(value ?? 1));
    });
    if (code !== 0) throw new Error(`Dry-run rebuild exited with ${code}.`);
  } finally { await prisma.user.delete({ where: { id: user.id } }); await prisma.$disconnect(); }
}
main().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
