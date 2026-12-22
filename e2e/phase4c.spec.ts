import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function capturedAction(page: Page, email: string, purpose: string) {
  let action = "";
  await expect.poll(async () => {
    const response = await page.request.get(`/api/test/email-capture?recipient=${encodeURIComponent(email)}`);
    const body = await response.json() as { messages: { purpose: string; actionUrl: string | null }[] };
    action = body.messages.filter((message) => message.purpose === purpose).at(-1)?.actionUrl ?? "";
    return action.length;
  }).toBeGreaterThan(0);
  return action;
}

test("English verification and password reset use capture delivery and revoke old sessions", async ({ page }) => {
  const email = "phase4c-recovery@example.test";
  await page.goto("/en/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.locator("#password").fill("SecureWordX123");
  await page.locator("#confirmPassword").fill("SecureWordX123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Email not verified")).toBeVisible();
  await page.goto(await capturedAction(page, email, "verification"));
  await expect(page.getByRole("heading", { name: "Email verified" })).toBeVisible();
  await page.goto("/en/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page.getByText("If an account exists for that email, a password reset link has been sent.")).toBeVisible();
  await page.goto(await capturedAction(page, email, "password-reset"));
  await page.locator("#new-password").fill("NewSecureWordX456");
  await page.locator("#confirm-new-password").fill("NewSecureWordX456");
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page.getByRole("heading", { name: "Password changed" })).toBeFocused();
  expect(await (await page.request.get("/api/auth/get-session")).json()).toBeNull();
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.locator("#password").fill("NewSecureWordX456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
});

test("Turkish recovery is mobile, keyboard accessible, and has no serious axe findings", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/tr/forgot-password");
  for (let index = 0; index < 12 && await page.evaluate(() => document.activeElement?.id !== "recovery-email"); index += 1) await page.keyboard.press("Tab");
  await expect(page.getByLabel("E-posta")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
});

test("health endpoints stay minimal and guest gameplay remains reachable", async ({ page }) => {
  expect(await (await page.request.get("/api/health/live")).json()).toEqual({ status: "live" });
  expect((await page.request.get("/api/health/ready")).status()).toBe(200);
  const landing = await page.request.get("/en");
  const csp = landing.headers()["content-security-policy"];
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(csp.match(/script-src[^;]*/)?.[0]).not.toContain("unsafe-inline");
  expect(await landing.text()).toContain(csp.match(/'nonce-([^']+)'/)![1]);
  expect(landing.headers()["referrer-policy"]).toBe("no-referrer");
  expect(landing.headers()["x-content-type-options"]).toBe("nosniff");
  expect(await landing.text()).not.toContain("wordx-test-auth-secret-at-least-thirty-two-characters");
  expect((await page.request.get("/api/auth/get-session")).headers()["cache-control"]).toContain("no-store");
  await page.goto("/en/play");
  await expect(page.getByRole("button", { name: "Start Classic" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start Quick Rush" })).toBeVisible();
});
