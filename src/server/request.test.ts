import { describe, expect, it } from "vitest";
import { boundedJson } from "./request";
import { readServerEnvironment } from "./env";

describe("request boundaries", () => {
  const request = (body: string, headers = {}) => new Request("http://127.0.0.1:3000/api/play", {
    method: "POST", headers: { "content-type": "application/json", ...headers }, body,
  });

  it("bounds the stream in bytes even with a false or missing length", async () => {
    await expect(boundedJson(request('"ı"'), 3)).rejects.toMatchObject({ status: 413 });
    await expect(boundedJson(request("abcdef", { "content-length": "1" }), 5)).rejects.toMatchObject({ status: 413 });
    await expect(boundedJson(request("{}"), 2)).resolves.toEqual({});
  });
  it("rejects cross-site, invalid media type and invalid JSON", async () => {
    await expect(boundedJson(request("{}", { origin: "https://foreign.example" }))).rejects.toMatchObject({ status: 403 });
    await expect(boundedJson(request("{}", { "content-type": "text/plain" }))).rejects.toMatchObject({ status: 415 });
    await expect(boundedJson(request("{"))).rejects.toMatchObject({ status: 400 });
  });
  it("can require verification in capture tests and never disables it in live environments", () => {
    expect(readServerEnvironment({ WORDX_ENVIRONMENT: "test" }).requireEmailVerification).toBe(false);
    expect(readServerEnvironment({ WORDX_ENVIRONMENT: "test", WORDX_REQUIRE_EMAIL_VERIFICATION: "true" }).requireEmailVerification).toBe(true);
    for (const classification of ["production", "staging"]) {
      expect(readServerEnvironment({
        WORDX_ENVIRONMENT: classification, WORDX_PUBLIC_ACCOUNTS_ENABLED: "false",
        WORDX_PUBLIC_URL: "https://isolated.example", WORDX_SESSION_SECRET: "a".repeat(32),
        WORDX_REQUIRE_EMAIL_VERIFICATION: "false",
      }).requireEmailVerification).toBe(true);
    }
  });
  it("requires a classification and rejects preview inheritance and live test controls", () => {
    expect(() => readServerEnvironment({ NODE_ENV: "production" })).toThrow("Explicit");
    const preview = { WORDX_ENVIRONMENT: "preview", WORDX_PUBLIC_ACCOUNTS_ENABLED: "false",
      WORDX_SESSION_SECRET: "a".repeat(32), WORDX_PUBLIC_URL: "https://isolated.example" };
    expect(readServerEnvironment(preview).publicAccountsEnabled).toBe(false);
    for (const override of [{ DATABASE_URL: "postgresql://db.example/public" }, { WORDX_PUBLIC_ACCOUNTS_ENABLED: "true" },
      { NEXT_PUBLIC_WORDX_TEST_QUICK_SECONDS: "1" }, { WORDX_ENABLE_TEST_CLOCK: "1" },
      { NEXT_PUBLIC_WORDX_BROWSER_TEST: "1" }, { BETTER_AUTH_URL: "https://foreign.example" }]) {
      expect(() => readServerEnvironment({ ...preview, ...override })).toThrow();
    }
  });
  it.each([
    "DATABASE_URL", "WORDX_TEST_DATABASE_URL", "BETTER_AUTH_SECRET",
    "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET", "CRON_SECRET",
  ])("rejects an inherited %s in a guest preview before startup", (key) => {
    const preview = {
      VERCEL_ENV: "preview", WORDX_ENVIRONMENT: "preview", WORDX_PUBLIC_ACCOUNTS_ENABLED: "false",
      WORDX_PUBLIC_URL: "https://preview.example", WORDX_SESSION_SECRET: "p".repeat(32),
    };
    expect(readServerEnvironment(preview).publicAccountsEnabled).toBe(false);
    const value = key.endsWith("_URL") ? "postgresql://127.0.0.1/unused" : "x".repeat(40);
    expect(() => readServerEnvironment({ ...preview, [key]: value })).toThrow(/Preview must not inherit/);
  });
});
