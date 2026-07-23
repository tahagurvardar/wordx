import { afterEach, describe, expect, it, vi } from "vitest";
import { resetServerEnvironmentForTests } from "./env";
import { isAuthorizedCronRequest } from "./cron-auth";

afterEach(() => { vi.unstubAllEnvs(); resetServerEnvironmentForTests(); });

describe("cron authorization", () => {
  it("accepts the exact bearer secret", () => {
    vi.stubEnv("CRON_SECRET", "test-cron-secret-at-least-thirty-two-characters"); resetServerEnvironmentForTests();
    expect(isAuthorizedCronRequest(new Request("http://localhost", { headers: { authorization: "Bearer test-cron-secret-at-least-thirty-two-characters" } }))).toBe(true);
  });
  it("rejects missing, malformed, and incorrect secrets", () => {
    vi.stubEnv("CRON_SECRET", "test-cron-secret-at-least-thirty-two-characters"); resetServerEnvironmentForTests();
    expect(isAuthorizedCronRequest(new Request("http://localhost"))).toBe(false);
    expect(isAuthorizedCronRequest(new Request("http://localhost", { headers: { authorization: "Basic no" } }))).toBe(false);
    expect(isAuthorizedCronRequest(new Request("http://localhost", { headers: { authorization: "Bearer wrong" } }))).toBe(false);
  });
});
