import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "./operations/logger";
import { resetServerEnvironmentForTests } from "./env";

const session = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }));
const storage = vi.hoisted(() => ({ $queryRaw: vi.fn() }));
vi.mock("./session", () => ({ getServerSession: vi.fn(async () => session.current) }));
vi.mock("./database", () => ({ getPrisma: vi.fn(() => storage) }));

const { POST, GET } = await import("@/app/api/daily/route");
const malformed = () => new NextRequest("http://127.0.0.1:3100/api/daily", {
  method: "POST", headers: { "content-type": "application/json", origin: "http://127.0.0.1:3100" }, body: "{not json",
});

beforeEach(() => {
  vi.stubEnv("WORDX_ENVIRONMENT", "test");
  resetServerEnvironmentForTests();
  storage.$queryRaw.mockReset();
  vi.spyOn(logger, "error").mockImplementation(() => {});
});
afterEach(() => {
  session.current = null;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetServerEnvironmentForTests();
});

describe("Daily request quotas", () => {
  it("denies a signed-in caller when quota storage fails, before parsing the body", async () => {
    session.current = { user: { id: "synthetic-user" } };
    storage.$queryRaw.mockRejectedValueOnce(new Error("synthetic outage"));
    const response = await POST(malformed());
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "RATE_LIMITED" });
  });

  it("caps guest traffic per instance and refuses further bodies without parsing them", async () => {
    for (let i = 0; i < 600; i++) {
      const response = await GET(new NextRequest("http://127.0.0.1:3100/api/daily?locale=xx"));
      expect(response.status).toBe(400);
    }
    const response = await POST(malformed());
    expect(response.status).toBe(429);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(storage.$queryRaw).not.toHaveBeenCalled();
  });
});
