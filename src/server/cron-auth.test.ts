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

  it("rejects a missing or short configuration even with a matching header", () => {
    const request = new Request("http://localhost", { headers: { authorization: "Bearer short" } });
    for (const secret of [undefined, "short"]) {
      vi.stubEnv("CRON_SECRET", secret);
      resetServerEnvironmentForTests();
      expect(isAuthorizedCronRequest(request)).toBe(false);
    }
  });
});
