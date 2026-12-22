import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { POST as auth } from "@/app/api/auth/[...all]/route";
import { POST as deleteAccount } from "@/app/api/account/delete/route";
import { POST as daily } from "@/app/api/daily/route";
import { getPrisma } from "./database";
import { resetServerEnvironmentForTests } from "./env";

// Call route handlers in process. Never print a cookie value in an assertion.
function checkCookie(response: Response, name: string, secure: boolean) {
  const header = response.headers.getSetCookie().find(value => value.startsWith(name + "="));
  if (!header) throw new Error(`Missing cookie ${name}`);
  const [pair, ...fields] = header.split(/;\s*/);
  const attributes = fields.map(field => field.toLowerCase());
  expect(attributes).toEqual(expect.arrayContaining(["httponly", "samesite=lax", "path=/"]));
  expect(attributes.includes("secure")).toBe(secure);
  expect(attributes.some(field => field.startsWith("domain="))).toBe(false);
  return { pair, attributes };
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvironmentForTests();
});

it.each([
  ["preview", "https://preview.example", true],
  ["staging", "https://staging.example", true],
  ["production", "https://guest.example", true],
  ["test", "https://127.0.0.1:3100", true],
  ["test", "http://127.0.0.1:3100", false],
] as const)("sets a host-only Daily cookie for %s at %s", async (classification, origin, secure) => {
  for (const key of ["DATABASE_URL", "WORDX_TEST_DATABASE_URL", "BETTER_AUTH_SECRET", "CRON_SECRET",
    "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET"]) vi.stubEnv(key, undefined);
  vi.stubEnv("WORDX_ENVIRONMENT", classification);
  vi.stubEnv("WORDX_PUBLIC_ACCOUNTS_ENABLED", "false");
  vi.stubEnv("WORDX_PUBLIC_URL", origin);
  vi.stubEnv("BETTER_AUTH_URL", origin);
  vi.stubEnv("WORDX_SESSION_SECRET", "s".repeat(32));
  resetServerEnvironmentForTests();
  const result = await daily(new NextRequest(origin + "/api/daily", {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ operation: "start", mode: "practice", locale: "tr" }),
  }));
  expect(result.status).toBe(200);
  checkCookie(result, "wordx_daily_tr", secure);
});

it("issues and clears host-only secure account cookies over a synthetic HTTPS origin", async () => {
  const url = process.env.WORDX_TEST_DATABASE_URL;
  if (process.env.WORDX_ENVIRONMENT !== "test" || !url || process.env.DATABASE_URL !== url ||
      !["127.0.0.1", "localhost"].includes(new URL(url).hostname) ||
      !new URL(url).pathname.endsWith("_test") || process.env.WORDX_EMAIL_ADAPTER !== "capture") {
    throw new Error("Requires loopback test database and capture email");
  }
  const origin = "https://127.0.0.1:3100";
  vi.stubEnv("WORDX_PUBLIC_URL", origin);
  vi.stubEnv("BETTER_AUTH_URL", origin);
  vi.stubEnv("WORDX_ALLOW_INSECURE_TEST_COOKIES", "1");
  vi.stubEnv("WORDX_REQUIRE_EMAIL_VERIFICATION", "false");
  resetServerEnvironmentForTests();
  const email = `cookie-${randomUUID()}@example.test`;
  const password = `Synthetic1${randomUUID()}`;
  const headers = { origin, "content-type": "application/json" };
  const db = getPrisma();
  try {
    const signup = await auth(new Request(origin + "/api/auth/sign-up/email", {
      method: "POST", headers, body: JSON.stringify({ name: "Synthetic", email, password }),
    }));
    expect(signup.status).toBe(200);
    const tokenName = "__Secure-wordx.session_token";
    const { pair } = checkCookie(signup, tokenName, true);
    expect(signup.headers.getSetCookie().some(value => value.startsWith("wordx.session_token="))).toBe(false);
    const signout = await auth(new Request(origin + "/api/auth/sign-out", {
      method: "POST", headers: { ...headers, cookie: pair }, body: "{}",
    }));
    expect(signout.status).toBe(200);
    expect(checkCookie(signout, tokenName, true).attributes).toContain("max-age=0");
    const signin = await auth(new Request(origin + "/api/auth/sign-in/email", {
      method: "POST", headers, body: JSON.stringify({ email, password }),
    }));
    expect(signin.status).toBe(200);
    const signedIn = checkCookie(signin, tokenName, true);
    expect(signedIn.pair === pair).toBe(false);
    const deleted = await deleteAccount(new Request(origin + "/api/account/delete", {
      method: "POST", headers: { ...headers, cookie: signedIn.pair }, body: JSON.stringify({ password }),
    }));
    expect(deleted.status).toBe(200);
    for (const name of ["__Secure-wordx.session_token", "__Secure-wordx.session_data", "wordx.session_token", "wordx.session_data"]) {
      const cleared = checkCookie(deleted, name, true);
      expect(cleared.pair === name + "=").toBe(true);
      expect(cleared.attributes).toContain("max-age=0");
    }
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
