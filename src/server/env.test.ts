import { describe, expect, it } from "vitest";
import { readServerEnvironment } from "./env";

function remoteDatabaseUrl() {
  const databaseUrl = new URL("postgresql://database.example/wordx");
  databaseUrl.username = "user";
  databaseUrl.password = "password";
  return databaseUrl.toString();
}

describe("server environment", () => {
  it("supports isolated test capture configuration", () => {
    const environment = readServerEnvironment({ NODE_ENV: "test", WORDX_ENVIRONMENT: "test", WORDX_PUBLIC_URL: "http://127.0.0.1:3000" });
    expect(environment.emailAdapter).toBe("capture");
    expect(environment.publicAccountsEnabled).toBe(true);
  });

  it.each(["local", "test"])("rejects unsafe cookie origins for %s accounts", (classification) => {
    const local = { WORDX_ENVIRONMENT: classification, WORDX_PUBLIC_URL: "http://127.0.0.1:3100" };
    expect(readServerEnvironment(local).betterAuthUrl).toBe(local.WORDX_PUBLIC_URL);
    expect(() => readServerEnvironment({ ...local, BETTER_AUTH_URL: "http://localhost:3100" })).toThrow(/origins/);
    expect(() => readServerEnvironment({ ...local, WORDX_PUBLIC_URL: "http://remote.example" })).toThrow(/loopback/);
  });

  it.each(["preview", "staging", "production"])("rejects insecure cookie overrides in %s", (classification) => {
    const guest = {
      WORDX_ENVIRONMENT: classification, WORDX_PUBLIC_ACCOUNTS_ENABLED: "false",
      WORDX_PUBLIC_URL: "https://guest.example", WORDX_SESSION_SECRET: "a".repeat(32),
    };
    expect(readServerEnvironment(guest).publicAccountsEnabled).toBe(false);
    expect(() => readServerEnvironment({ ...guest, WORDX_ALLOW_INSECURE_TEST_COOKIES: "1" })).toThrow(/forbidden/);
    expect(() => readServerEnvironment({ ...guest, WORDX_PUBLIC_URL: "http://guest.example" })).toThrow(/HTTPS/);
  });

  it("requires HTTPS and complete values in production", () => {
    expect(() => readServerEnvironment({ WORDX_ENVIRONMENT: "production", WORDX_PUBLIC_ACCOUNTS_ENABLED: "true", WORDX_PUBLIC_URL: "http://wordx.example", BETTER_AUTH_URL: "http://wordx.example" })).toThrow();
  });

  it("rejects short secrets and insecure test cookies in production-like environments", () => {
    const production = {
      WORDX_ENVIRONMENT: "staging",
      WORDX_PUBLIC_ACCOUNTS_ENABLED: "true",
      WORDX_PUBLIC_URL: "https://staging.wordx.example",
      BETTER_AUTH_URL: "https://staging.wordx.example",
      DATABASE_URL: remoteDatabaseUrl(),
      BETTER_AUTH_SECRET: "a".repeat(32),
      WORDX_SESSION_SECRET: "b".repeat(32),
      CRON_SECRET: "c".repeat(32),
      WORDX_EMAIL_ADAPTER: "resend",
      RESEND_API_KEY: "synthetic",
      RESEND_WEBHOOK_SECRET: "synthetic",
      WORDX_EMAIL_FROM: "WordX <wordx@example.invalid>",
    };
    expect(() => readServerEnvironment({ ...production, CRON_SECRET: "short" })).toThrow("at least 32");
    expect(() => readServerEnvironment({ ...production, WORDX_ALLOW_INSECURE_TEST_COOKIES: "1" })).toThrow("forbidden");
  });

  it("requires an explicit account boundary in staging and production", () => {
    expect(() => readServerEnvironment({ WORDX_ENVIRONMENT: "staging" })).toThrow("WORDX_PUBLIC_ACCOUNTS_ENABLED");
    expect(() => readServerEnvironment({ WORDX_ENVIRONMENT: "production", WORDX_PUBLIC_ACCOUNTS_ENABLED: "sometimes" })).toThrow();
  });

  it("allows capture without Resend only for explicit guest-only staging", () => {
    const guestStaging = {
      WORDX_ENVIRONMENT: "staging",
      WORDX_PUBLIC_ACCOUNTS_ENABLED: "false",
      WORDX_PUBLIC_URL: "https://wordx-staging.vercel.app",
      BETTER_AUTH_URL: "https://wordx-staging.vercel.app",
      DATABASE_URL: remoteDatabaseUrl(),
      BETTER_AUTH_SECRET: "a".repeat(32),
      WORDX_SESSION_SECRET: "b".repeat(32),
      CRON_SECRET: "c".repeat(32),
      WORDX_EMAIL_ADAPTER: "capture",
    };
    const environment = readServerEnvironment(guestStaging);
    expect(environment.publicAccountsEnabled).toBe(false);
    expect(environment.emailAdapter).toBe("capture");
    expect(environment.resendApiKey).toBeUndefined();
    expect(() => readServerEnvironment({ ...guestStaging, WORDX_EMAIL_ADAPTER: "resend" })).toThrow("must use capture");
  });

  it("keeps Resend mandatory for account-enabled production-like environments", () => {
    const accountStaging = {
      WORDX_ENVIRONMENT: "staging",
      WORDX_PUBLIC_ACCOUNTS_ENABLED: "true",
      WORDX_PUBLIC_URL: "https://wordx-staging.vercel.app",
      BETTER_AUTH_URL: "https://wordx-staging.vercel.app",
      DATABASE_URL: remoteDatabaseUrl(),
      BETTER_AUTH_SECRET: "a".repeat(32),
      WORDX_SESSION_SECRET: "b".repeat(32),
      CRON_SECRET: "c".repeat(32),
      WORDX_EMAIL_ADAPTER: "capture",
    };
    expect(() => readServerEnvironment(accountStaging)).toThrow("require Resend");
  });

  it("rejects malformed sender addresses", () => {
    expect(() => readServerEnvironment({ WORDX_ENVIRONMENT: "test", WORDX_EMAIL_ADAPTER: "resend", RESEND_API_KEY: "fake", RESEND_WEBHOOK_SECRET: "fake", WORDX_EMAIL_FROM: "not-an-email" })).toThrow();
  });
});
