import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";

const forbidden = [
  /\bre_[A-Za-z0-9]{20,}\b/g,
  /\bwhsec_[A-Za-z0-9+/=_-]{20,}\b/g,
  /postgres(?:ql)?:\/\/[^\s:"']+:[^\s@"']+@(?!(?:127\.0\.0\.1|localhost))/gi,
  /(?:BETTER_AUTH_SECRET|WORDX_SESSION_SECRET|CRON_SECRET)\s*=\s*["']?[A-Za-z0-9+/=_-]{32,}/g,
];

async function main() {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
  const findings: string[] = [];
  for (const file of files) {
    if (file === "scripts/secret-scan.ts" || /package-lock\.json$|\.(?:ico|png|jpg|woff2?)$/i.test(file)) continue;
    const content = await readFile(file, "utf8").catch(() => "");
    const scannable = file === ".env.example" ? content.replace("postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public", "documented-placeholder") : content;
    if (forbidden.some((pattern) => { pattern.lastIndex = 0; return pattern.test(scannable); })) findings.push(file);
  }
  if (findings.length) throw new Error(`Potential committed secret patterns found in: ${findings.join(", ")}`);
  process.stdout.write(`[secret-scan] ${files.length} tracked/unignored files checked; no high-confidence secret pattern found\n`);
}
main().catch((error: unknown) => { process.stderr.write(`[secret-scan] ${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
