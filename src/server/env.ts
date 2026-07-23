import { z } from "zod";
import { OperationalError } from "./operations/errors";

const environmentSchema = z.enum(["local", "test", "preview", "staging", "production"]);
const emailSchema = z.enum(["capture", "resend"]);
const urlSchema = z.string().url();
const emailAddressSchema = z.string().email();

export interface ServerEnvironment {
  classification: z.infer<typeof environmentSchema>;
  nodeEnv: string;
  databaseUrl?: string;
  betterAuthSecret?: string;
  betterAuthUrl: string;
  sessionSecret?: string;
  publicUrl: string;
  emailAdapter: z.infer<typeof emailSchema>;
  resendApiKey?: string;
  emailFrom?: string;
  emailReplyTo?: string;
  resendWebhookSecret?: string;
  cronSecret?: string;
  allowInsecureTestCookies: boolean;
}

function optional(value: string | undefined) { return value?.trim() || undefined; }
function assertHttps(name: string, value: string) {
  if (new URL(value).protocol !== "https:") throw new OperationalError("CONFIGURATION", `${name} must use HTTPS in production.`);
}

export function readServerEnvironment(source: Partial<NodeJS.ProcessEnv> = process.env): ServerEnvironment {
  const classification = environmentSchema.parse(source.WORDX_ENVIRONMENT ?? (source.NODE_ENV === "test" ? "test" : "local"));
  const productionLike = classification === "production" || classification === "staging";
  const publicUrl = urlSchema.parse(source.WORDX_PUBLIC_URL ?? source.BETTER_AUTH_URL ?? "http://127.0.0.1:3000");
  const betterAuthUrl = urlSchema.parse(source.BETTER_AUTH_URL ?? publicUrl);
  const emailAdapter = emailSchema.parse(source.WORDX_EMAIL_ADAPTER ?? (productionLike ? "resend" : "capture"));
  const environment: ServerEnvironment = {
    classification,
    nodeEnv: source.NODE_ENV ?? "development",
    databaseUrl: optional(source.DATABASE_URL),
    betterAuthSecret: optional(source.BETTER_AUTH_SECRET),
    betterAuthUrl,
    sessionSecret: optional(source.WORDX_SESSION_SECRET),
    publicUrl,
    emailAdapter,
    resendApiKey: optional(source.RESEND_API_KEY),
    emailFrom: optional(source.WORDX_EMAIL_FROM),
    emailReplyTo: optional(source.WORDX_EMAIL_REPLY_TO),
    resendWebhookSecret: optional(source.RESEND_WEBHOOK_SECRET),
    cronSecret: optional(source.CRON_SECRET),
    allowInsecureTestCookies: source.WORDX_ALLOW_INSECURE_TEST_COOKIES === "1",
  };
  if (productionLike) {
    assertHttps("WORDX_PUBLIC_URL", publicUrl);
    assertHttps("BETTER_AUTH_URL", betterAuthUrl);
    if (!environment.databaseUrl || !environment.betterAuthSecret || !environment.sessionSecret || !environment.cronSecret) {
      throw new OperationalError("CONFIGURATION", "Required production server configuration is incomplete.");
    }
    if ([environment.betterAuthSecret, environment.sessionSecret, environment.cronSecret].some((value) => value!.length < 32)) {
      throw new OperationalError("CONFIGURATION", "Production server secrets must be at least 32 characters.");
    }
    if (environment.allowInsecureTestCookies) {
      throw new OperationalError("CONFIGURATION", "Insecure test cookies are forbidden in production-like environments.");
    }
  }
  if (emailAdapter === "resend") {
    if (!environment.resendApiKey || !environment.emailFrom || !environment.resendWebhookSecret) {
      throw new OperationalError("CONFIGURATION", "Resend configuration is incomplete.");
    }
    emailAddressSchema.parse(environment.emailFrom.replace(/^.*<([^>]+)>$/, "$1"));
    if (environment.emailReplyTo) emailAddressSchema.parse(environment.emailReplyTo);
  }
  return environment;
}

let cached: ServerEnvironment | undefined;
export function getServerEnvironment(): ServerEnvironment { return cached ??= readServerEnvironment(); }
export function resetServerEnvironmentForTests() { cached = undefined; }
