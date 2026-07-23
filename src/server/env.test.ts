import { describe, expect, it } from "vitest";
import { readServerEnvironment } from "./env";

describe("server environment", () => {
  it("supports isolated test capture configuration", () => {
    expect(readServerEnvironment({ NODE_ENV: "test", WORDX_ENVIRONMENT: "test", WORDX_PUBLIC_URL: "http://127.0.0.1:3000" }).emailAdapter).toBe("capture");
  });

  it("requires HTTPS and complete values in production", () => {
    expect(() => readServerEnvironment({ WORDX_ENVIRONMENT: "production", WORDX_PUBLIC_URL: "http://wordx.example", BETTER_AUTH_URL: "http://wordx.example" })).toThrow();
  });

  it("rejects short secrets and insecure test cookies in production-like environments", () => {
    const databaseUrl = new URL("postgresql://database.example/wordx");
    databaseUrl.username = "user";
    databaseUrl.password = "password";
    const production = {
      WORDX_ENVIRONMENT: "staging",
      WORDX_PUBLIC_URL: "https://staging.wordx.example",
      BETTER_AUTH_URL: "https://staging.wordx.example",
      DATABASE_URL: databaseUrl.toString(),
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

  it("rejects malformed sender addresses", () => {
    expect(() => readServerEnvironment({ WORDX_ENVIRONMENT: "test", WORDX_EMAIL_ADAPTER: "resend", RESEND_API_KEY: "fake", RESEND_WEBHOOK_SECRET: "fake", WORDX_EMAIL_FROM: "not-an-email" })).toThrow();
  });
});
