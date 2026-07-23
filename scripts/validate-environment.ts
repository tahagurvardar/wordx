import { readFile } from "node:fs/promises";
import { readServerEnvironment } from "../src/server/env";

const requiredNames = ["WORDX_ENVIRONMENT", "WORDX_PUBLIC_ACCOUNTS_ENABLED", "DATABASE_URL", "WORDX_TEST_DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "WORDX_SESSION_SECRET", "WORDX_EMAIL_ADAPTER", "RESEND_API_KEY", "WORDX_EMAIL_FROM", "WORDX_EMAIL_REPLY_TO", "WORDX_PUBLIC_URL", "RESEND_WEBHOOK_SECRET", "CRON_SECRET"];

async function main() {
  const template = await readFile(".env.example", "utf8");
  const missing = requiredNames.filter((name) => !new RegExp(`^${name}=`, "m").test(template));
  if (missing.length) throw new Error(`.env.example is missing required names: ${missing.join(", ")}`);
  const environment = readServerEnvironment();
  process.stdout.write(`[environment] valid ${environment.classification} configuration; email=${environment.emailAdapter}\n`);
}
main().catch((error: unknown) => { process.stderr.write(`[environment] ${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
