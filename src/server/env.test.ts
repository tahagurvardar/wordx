import { describe, expect, it } from "vitest";
import { readServerEnvironment } from "./env";

describe("server environment", () => {
  it("supports isolated test capture configuration", () => {
    expect(readServerEnvironment({ NODE_ENV: "test", WORDX_ENVIRONMENT: "test", WORDX_PUBLIC_URL: "http://127.0.0.1:3000" }).emailAdapter).toBe("capture");
  });

  it("requires HTTPS and complete values in production", () => {
    expect(() => readServerEnvironment({ WORDX_ENVIRONMENT: "production", WORDX_PUBLIC_URL: "http://wordx.example", BETTER_AUTH_URL: "http://wordx.example" })).toThrow();
  });

  it("rejects malformed sender addresses", () => {
    expect(() => readServerEnvironment({ WORDX_ENVIRONMENT: "test", WORDX_EMAIL_ADAPTER: "resend", RESEND_API_KEY: "fake", RESEND_WEBHOOK_SECRET: "fake", WORDX_EMAIL_FROM: "not-an-email" })).toThrow();
  });
});
