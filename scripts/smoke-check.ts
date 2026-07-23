import { z } from "zod";

const base = z.string().url().parse(process.env.WORDX_SMOKE_BASE_URL ?? "http://127.0.0.1:3100").replace(/\/$/, "");
const routes = ["/", "/tr", "/en", "/tr/play", "/en/play", "/tr/daily", "/en/daily", "/tr/sign-up", "/en/sign-in", "/api/health/live", "/api/health/ready"];

async function main() {
  let failed = 0;
  for (const route of routes) {
    try {
      const response = await fetch(`${base}${route}`, { redirect: "manual", signal: AbortSignal.timeout(5_000) });
      const acceptable = route === "/api/health/ready" ? [200, 503].includes(response.status) : response.status >= 200 && response.status < 400;
      if (!acceptable) failed += 1;
      process.stdout.write(`[smoke] ${route} ${response.status}\n`);
    } catch { failed += 1; process.stdout.write(`[smoke] ${route} unavailable\n`); }
  }
  if (failed) throw new Error(`${failed} smoke checks failed.`);
}
main().catch((error: unknown) => { process.stderr.write(`[smoke] ${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
