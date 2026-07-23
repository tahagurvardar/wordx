import { execFileSync } from "node:child_process";

const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split(/\r?\n/);
const forbidden = tracked.filter((file) => /^(?:\.next|playwright-report|test-results|\.playwright-artifacts|\.wordx-postgres|coverage)\//.test(file) || /\.(?:dump|backup|log)$/.test(file));
if (forbidden.length) { process.stderr.write(`[artifacts] generated artifacts are tracked: ${forbidden.join(", ")}\n`); process.exitCode = 1; }
else process.stdout.write("[artifacts] no generated runtime artifacts are tracked\n");
