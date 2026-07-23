import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getAuth: vi.fn() }));
vi.mock("@/server/auth", () => ({ getAuth: auth.getAuth }));

import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { POST as preferencesPost } from "@/app/api/account/preferences/route";
import { GET as captureGet } from "@/app/api/test/email-capture/route";
import { resetServerEnvironmentForTests } from "@/server/env";
import { getServerSession } from "@/server/session";

describe("public account server boundary", () => {
  beforeEach(() => {
    vi.stubEnv("WORDX_ENVIRONMENT", "test");
    vi.stubEnv("WORDX_PUBLIC_ACCOUNTS_ENABLED", "false");
    vi.stubEnv("NEXT_PUBLIC_WORDX_BROWSER_TEST", "1");
    resetServerEnvironmentForTests();
    auth.getAuth.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetServerEnvironmentForTests();
  });

  it("denies auth mutations before Better Auth or email callbacks initialize", async () => {
    const response = await authPost(new Request("http://127.0.0.1/api/auth/sign-up/email", { method: "POST", body: "{}" }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "ACCOUNTS_UNAVAILABLE" });
    expect(auth.getAuth).not.toHaveBeenCalled();
  });

  it("denies account mutations and suppresses server session lookup", async () => {
    const response = await preferencesPost(new Request("http://127.0.0.1/api/account/preferences", { method: "POST", body: "{}" }));
    expect(response.status).toBe(503);
    expect(await getServerSession(new Headers())).toBeNull();
    expect(auth.getAuth).not.toHaveBeenCalled();
  });

  it("keeps the capture inbox unavailable even in browser-test mode", async () => {
    const response = captureGet(new Request("http://127.0.0.1/api/test/email-capture"));
    expect(response.status).toBe(404);
  });
});
