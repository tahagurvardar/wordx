import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as maintenance } from "@/app/api/cron/maintenance/route";
import { POST as reconcile } from "@/app/api/cron/reconcile/route";
import { getPrisma } from "./database";
import { runCron } from "./cron-route";
import { resetServerEnvironmentForTests } from "./env";
import { logger } from "./operations/logger";

vi.mock("./database", () => ({
  getPrisma: vi.fn(() => { throw new Error("synthetic storage detail"); }),
}));

const secret = "a".repeat(40);
const bearer = "Bearer " + secret;
function post(query = "", authorization = bearer, body?: string) {
  return new Request("http://127.0.0.1:3100/api/cron/job" + query, {
    method: "POST", headers: authorization ? { authorization } : {}, body,
  });
}

beforeEach(() => {
  vi.stubEnv("WORDX_ENVIRONMENT", "test");
  vi.stubEnv("CRON_SECRET", secret);
  resetServerEnvironmentForTests();
  vi.clearAllMocks();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetServerEnvironmentForTests();
});

for (const [name, handle, limit] of [["maintenance", maintenance, 500], ["reconcile", reconcile, 50]] as const) {
  describe(name + " cron boundary", () => {
    it("accepts an empty POST stream and defaults to a read-only batch", async () => {
      const response = await runCron(name, post("", bearer, ""), async ({ dryRun, batchSize }) => ({ dryRun, batchSize }));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: "ok", dryRun: true, batchSize: name === "maintenance" ? 100 : 10 });
    });

    it("requires the exact bearer before parsing the request or accessing storage", async () => {
      for (const header of ["", "Basic " + secret, "Bearer " + "b".repeat(40), bearer + ", " + bearer]) {
        const result = await handle(post("?dryRun=false&secret=" + secret, header));
        expect(result.status).toBe(401);
        expect(result.headers.get("cache-control")).toContain("no-store");
        expect(await result.json()).toEqual({ status: "unauthorized" });
      }
      expect(getPrisma).not.toHaveBeenCalled();
    });

    it("denies guest preview without connecting to storage", async () => {
      for (const key of ["CRON_SECRET", "DATABASE_URL", "WORDX_TEST_DATABASE_URL", "BETTER_AUTH_SECRET",
        "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET"]) vi.stubEnv(key, undefined);
      vi.stubEnv("WORDX_ENVIRONMENT", "preview");
      vi.stubEnv("WORDX_PUBLIC_ACCOUNTS_ENABLED", "false");
      vi.stubEnv("WORDX_PUBLIC_URL", "https://preview.example");
      vi.stubEnv("BETTER_AUTH_URL", "https://preview.example");
      vi.stubEnv("WORDX_SESSION_SECRET", "p".repeat(40));
      const result = await handle(post("?dryRun=false"));
      expect(result.status).toBe(401);
      expect(await result.json()).toEqual({ status: "unauthorized" });
      expect(getPrisma).not.toHaveBeenCalled();
    });

    it("keeps local manual requests read-only", async () => {
      vi.stubEnv("WORDX_ENVIRONMENT", "local");
      const result = await handle(post("?dryRun=false"));
      expect(result.status).toBe(400);
      expect(getPrisma).not.toHaveBeenCalled();
    });

    it.each(["dryRun=true&dryRun=false", "dryRun=no", "batchSize=1&batchSize=2", "batchSize=0",
      "batchSize=1.5", "batchSize=1e1", "batchSize=" + (limit + 1), "unexpected=1", "cursor=", "cursor=invalid"])(
      "rejects ambiguous or invalid options before storage (%s)", async query => {
        const result = await handle(post("?" + query));
        expect(result.status).toBe(400);
        expect(result.headers.get("cache-control")).toContain("no-store");
        expect(await result.json()).toEqual({ status: "invalid" });
        expect(getPrisma).not.toHaveBeenCalled();
      },
    );

    it("rejects payloads on a query-only endpoint", async () => {
      const result = await handle(post("?dryRun=false", bearer, '{"dryRun":true}'));
      expect(result.status).toBe(400);
      expect(getPrisma).not.toHaveBeenCalled();
    });

    it("returns a non-cacheable failure and logs only the operation and category", async () => {
      const log = vi.spyOn(logger, "error");
      const result = await handle(post("?batchSize=" + limit));
      expect(result.status).toBe(503);
      expect(result.headers.get("cache-control")).toContain("no-store");
      expect(await result.json()).toEqual({ status: "unavailable" });
      expect(log).toHaveBeenCalledWith({ event: "cron_failed", operation: name, errorCategory: "INTERNAL" });
    });
  });
}
