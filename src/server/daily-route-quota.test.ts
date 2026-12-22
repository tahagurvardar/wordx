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
  vi.stubEnv("DATABASE_URL", undefined);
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
  it("uses the shared limiter for guests on account deployments and denies storage failures", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://localhost/wordx_test");
    vi.stubEnv("WORDX_PUBLIC_ACCOUNTS_ENABLED", "true");
    resetServerEnvironmentForTests();
    storage.$queryRaw.mockRejectedValueOnce(new Error("synthetic outage"));
    expect((await POST(malformed())).status).toBe(429);
    expect(storage.$queryRaw).toHaveBeenCalledOnce();
  });
  it("denies a signed-in caller when quota storage fails, before parsing the body", async () => {
    session.current = { user: { id: "synthetic-user" } };
    storage.$queryRaw.mockRejectedValueOnce(new Error("synthetic outage"));
    const response = await POST(malformed());
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "RATE_LIMITED" });
  });

  it("caps cookie-less guest traffic per instance and refuses further bodies without parsing them", async () => {
    for (let i = 0; i < 120; i++) {
      const response = await GET(new NextRequest("http://127.0.0.1:3100/api/daily?locale=xx"));
      expect(response.status).toBe(400);
    }
    const response = await POST(malformed());
    expect(response.status).toBe(429);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(storage.$queryRaw).not.toHaveBeenCalled();
  });

  it("keeps serving a guest who holds a signed session while cookie-less traffic is throttled", async () => {
    const { ContentPackWordRepository } = await import("@/adapters/content-pack-word-repository");
    const { DailyService } = await import("@/server/daily/daily-service");
    const { signDailySession } = await import("@/server/daily/session-signing");
    const started = await new DailyService(new ContentPackWordRepository()).start("en", "practice");
    const signed = { ...started.session, quotaId: crypto.randomUUID() };
    const cookie = "wordx_daily_en=" + signDailySession(signed);
    expect((await GET(new NextRequest("http://127.0.0.1:3100/api/daily?locale=en"))).status).toBe(429);
    const held = await GET(new NextRequest("http://127.0.0.1:3100/api/daily?locale=en", { headers: { cookie } }));
    expect(held.status).toBe(200);
    for (let i = 0; i < 89; i++) await GET(new NextRequest("http://127.0.0.1:3100/api/daily?locale=en", { headers: { cookie } }));
    expect((await GET(new NextRequest("http://127.0.0.1:3100/api/daily?locale=en", { headers: { cookie } }))).status).toBe(429);
    const rotated = "wordx_daily_en=" + signDailySession({ ...signed, currentIncorrectGuesses: 1 });
    expect((await GET(new NextRequest("http://127.0.0.1:3100/api/daily?locale=en", { headers: { cookie: rotated } }))).status).toBe(429);
  });

  it("does not let one signed session spend the shared backstop for everyone else", async () => {
    const { ContentPackWordRepository } = await import("@/adapters/content-pack-word-repository");
    const { DailyService } = await import("@/server/daily/daily-service");
    const { signDailySession } = await import("@/server/daily/session-signing");
    const daily = new DailyService(new ContentPackWordRepository());
    const held = async (locale: "tr" | "en") => `wordx_daily_${locale}=` + signDailySession((await daily.start(locale, "practice")).session);
    const flooder = await held("tr");
    const bystander = await held("en");
    expect(bystander).not.toBe(flooder);
    const request = (cookie: string) => GET(new NextRequest("http://127.0.0.1:3100/api/daily?locale=en", { headers: { cookie } }));
    for (let i = 0; i < 3_100; i++) await request(flooder);
    expect((await request(flooder)).status).toBe(429);
    expect((await request(bystander)).status).toBe(200);
  }, 30_000);
});
