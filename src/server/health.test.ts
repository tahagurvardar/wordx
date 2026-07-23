import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => ({ query: vi.fn(), count: vi.fn() }));
vi.mock("@/server/database", () => ({ getPrisma: () => ({ $queryRaw: database.query, emailDeliveryEvent: { count: database.count } }) }));
import { checkReadiness } from "./health";
import { GET as liveness } from "@/app/api/health/live/route";

describe("health checks", () => {
  beforeEach(() => { database.query.mockReset(); database.count.mockReset(); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("keeps liveness independent of the database", async () => {
    database.query.mockRejectedValue(new Error("database secret raw failure"));
    expect(await (await liveness()).json()).toEqual({ status: "live" });
  });

  it("reports ready when configuration, database, and schema are available", async () => {
    database.query.mockResolvedValue([{ ok: 1 }]); database.count.mockResolvedValue(0);
    expect(await checkReadiness()).toEqual({ status: "ready", checks: { configuration: "ok", database: "ok", schema: "ok" } });
  });

  it("reports ready for valid guest-only capture configuration", async () => {
    vi.stubEnv("WORDX_PUBLIC_ACCOUNTS_ENABLED", "false");
    database.query.mockResolvedValue([{ ok: 1 }]); database.count.mockResolvedValue(0);
    expect(await checkReadiness()).toEqual({ status: "ready", checks: { configuration: "ok", database: "ok", schema: "ok" } });
  });

  it("returns a stable failure without raw database exceptions or secrets", async () => {
    database.query.mockRejectedValue(new Error("raw password detail from secret-host"));
    const result = await checkReadiness();
    expect(result.status).toBe("not_ready");
    expect(JSON.stringify(result)).not.toContain("password");
    expect(JSON.stringify(result)).not.toContain("secret-host");
  });
});
