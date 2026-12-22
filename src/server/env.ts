import { z } from "zod";
import { isPreviewDate, PACK_POLICIES, type ContentPreview } from "../content/pack-registry";
import { OperationalError } from "./operations/errors";

const environmentSchema = z.enum(["local", "test", "preview", "staging", "production"]);
const emailSchema = z.enum(["capture", "resend"]);
const booleanSchema = z.enum(["true", "false"]);
const urlSchema = z.string().url();
const emailAddressSchema = z.string().email();

export interface ServerEnvironment {
  classification: z.infer<typeof environmentSchema>;
  nodeEnv: string;
  publicAccountsEnabled: boolean;
  requireEmailVerification: boolean;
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
  /** Isolated local preview of unapproved content packs. Always null in production-like environments. */
  contentPreview: ContentPreview | null;
}

function readContentPreview(source: Partial<NodeJS.ProcessEnv>, classification: string): ContentPreview | null {
  const raw = optional(source.WORDX_CONTENT_PREVIEW);
  if (!raw) return null;
  if (!["local", "test"].includes(classification)) {
    throw new OperationalError("CONFIGURATION", "Content preview is forbidden outside local and test environments.");
  }
  const versions = raw.split(",").map((value) => value.trim());
  const from = optional(source.WORDX_CONTENT_PREVIEW_FROM) ?? "";
  const candidates = PACK_POLICIES.filter((policy) => policy.approval !== "approved").map((policy) => policy.version);
  if (!versions.length || versions.some((version) => !candidates.includes(version)) || !isPreviewDate(from)) {
    throw new OperationalError("CONFIGURATION", "Content preview needs unapproved pack versions and WORDX_CONTENT_PREVIEW_FROM as YYYY-MM-DD.");
  }
  return { versions, from };
}
function optional(value: string | undefined) { return value?.trim() || undefined; }
function assertHttps(name: string, value: string) {
  if (new URL(value).protocol !== "https:") throw new OperationalError("CONFIGURATION", `${name} must use HTTPS in production.`);
}

export function sessionCookieAttributes(environment: ServerEnvironment) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: new URL(environment.publicUrl).protocol === "https:",
    path: "/",
  };
}

export function readServerEnvironment(source: Partial<NodeJS.ProcessEnv> = process.env): ServerEnvironment {
  if (source.NODE_ENV === "production" && !source.WORDX_ENVIRONMENT) {
    throw new OperationalError("CONFIGURATION", "Explicit WORDX_ENVIRONMENT is required for production builds and runtime.");
  }
  const classification = environmentSchema.parse(source.WORDX_ENVIRONMENT ?? (source.NODE_ENV === "test" ? "test" : "local"));
  const productionLike = ["production","staging","preview"].includes(classification);
  if ((source.VERCEL_ENV === "preview" && classification !== "preview") ||
      (source.VERCEL_ENV === "production" && !["production","staging"].includes(classification))) {
    throw new OperationalError("CONFIGURATION", "Deployment classification mismatch.");
  }
  if (classification !== "test" && Object.entries(source).some(([key, value]) =>
    value && (/^NEXT_PUBLIC_WORDX_TEST_/.test(key) || ["WORDX_ENABLE_TEST_CLOCK", "NEXT_PUBLIC_WORDX_BROWSER_TEST", "WORDX_ALLOW_INSECURE_TEST_COOKIES"].includes(key)))) {
    throw new OperationalError("CONFIGURATION", "Test flags are forbidden outside tests.");
  }
  const publicAccountsValue = optional(source.WORDX_PUBLIC_ACCOUNTS_ENABLED);
  if (productionLike && !publicAccountsValue) {
    throw new OperationalError("CONFIGURATION", "WORDX_PUBLIC_ACCOUNTS_ENABLED must be explicit in production-like environments.");
  }
  const publicAccountsEnabled = publicAccountsValue ? booleanSchema.parse(publicAccountsValue) === "true" : true;
  const publicUrl = urlSchema.parse(source.WORDX_PUBLIC_URL ?? source.BETTER_AUTH_URL ?? "http://127.0.0.1:3000");
  const betterAuthUrl = urlSchema.parse(source.BETTER_AUTH_URL ?? publicUrl);
  const origin = new URL(publicUrl);
  if (origin.origin !== publicUrl || betterAuthUrl !== publicUrl || !["http:", "https:"].includes(origin.protocol)) {
    throw new OperationalError("CONFIGURATION", "Public and auth origins must match exactly.");
  }
  if (!productionLike && !["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname)) {
    throw new OperationalError("CONFIGURATION", "Local and test environments require a loopback origin.");
  }
  if (classification === "preview" && [
    source.DATABASE_URL, source.WORDX_TEST_DATABASE_URL, source.BETTER_AUTH_SECRET,
    source.RESEND_API_KEY, source.RESEND_WEBHOOK_SECRET, source.CRON_SECRET,
  ].some(optional)) {
    throw new OperationalError("CONFIGURATION", "Preview must not inherit database, auth, email or maintenance credentials.");
  }
  const emailAdapter = emailSchema.parse(source.WORDX_EMAIL_ADAPTER ?? (productionLike && publicAccountsEnabled ? "resend" : "capture"));
  const environment: ServerEnvironment = {
    classification,
    nodeEnv: source.NODE_ENV ?? "development",
    publicAccountsEnabled,
    requireEmailVerification: productionLike || booleanSchema.parse(source.WORDX_REQUIRE_EMAIL_VERIFICATION ?? "false") === "true",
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
    contentPreview: readContentPreview(source, classification),
  };
  if (productionLike) {
    if (classification === "preview" && publicAccountsEnabled) {
      throw new OperationalError("CONFIGURATION", "Preview accounts must remain disabled.");
    }
    assertHttps("WORDX_PUBLIC_URL", publicUrl);
    if (!environment.sessionSecret || (publicAccountsEnabled && (!environment.databaseUrl || !environment.betterAuthSecret || !environment.cronSecret))) {
      throw new OperationalError("CONFIGURATION", "Required production server configuration is incomplete.");
    }
    if ([environment.betterAuthSecret, environment.sessionSecret, environment.cronSecret].some((value) => value !== undefined && value.length < 32)) {
      throw new OperationalError("CONFIGURATION", "Production server secrets must be at least 32 characters.");
    }
    if (environment.allowInsecureTestCookies) {
      throw new OperationalError("CONFIGURATION", "Insecure test cookies are forbidden in production-like environments.");
    }
    if (environment.publicAccountsEnabled && emailAdapter !== "resend") {
      throw new OperationalError("CONFIGURATION", "Public accounts require Resend in production-like environments.");
    }
    if (!environment.publicAccountsEnabled && emailAdapter !== "capture") {
      throw new OperationalError("CONFIGURATION", "Guest-only production-like environments must use capture email.");
    }
  }
  if (emailAdapter === "resend") {
    if (!environment.resendApiKey || !environment.emailFrom || !environment.resendWebhookSecret) {
      throw new OperationalError("CONFIGURATION", "Resend configuration is incomplete.");
    }
    emailAddressSchema.parse(environment.emailFrom.replace(/^.*<([^>]+)>$/, "$1"));
    if (environment.emailReplyTo) emailAddressSchema.parse(environment.emailReplyTo);
  }
  if (!productionLike && emailAdapter !== "capture") {
    throw new OperationalError("CONFIGURATION", "Local and test environments require capture.");
  }
  return environment;
}

let cached: ServerEnvironment | undefined;
export function getServerEnvironment(): ServerEnvironment { return cached ??= readServerEnvironment(); }
export function resetServerEnvironmentForTests() { cached = undefined; }
