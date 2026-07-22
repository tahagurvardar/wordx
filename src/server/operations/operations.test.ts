import { describe, expect, it } from "vitest";
import { correlationIdFromHeaders, isSafeCorrelationId } from "./correlation";
import { redact } from "./logger";

describe("operational safety", () => {
  it("accepts only bounded safe correlation IDs", () => {
    expect(isSafeCorrelationId("request_1234-safe")).toBe(true);
    expect(isSafeCorrelationId("bad id")).toBe(false);
    expect(isSafeCorrelationId("x".repeat(65))).toBe(false);
    expect(correlationIdFromHeaders(new Headers({ "x-request-id": "bad id" }))).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("recursively redacts passwords, tokens, cookies, secrets, answers, and provider payloads", () => {
    expect(redact({ password: "p", nested: { resetToken: "t", cookie: "c", submittedAnswer: "word", safe: "ok" }, payload: { private: true } })).toEqual({ password: "[REDACTED]", nested: { resetToken: "[REDACTED]", cookie: "[REDACTED]", submittedAnswer: "[REDACTED]", safe: "ok" }, payload: "[REDACTED]" });
  });
});
