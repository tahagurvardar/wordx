import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectGuest(page: Page) {
  const response = await page.request.get("/api/auth/get-session");
  expect(response.status()).toBe(200);
  expect(await response.json()).toBeNull();
}

for (const [locale, create, pending, subject, verified, signIn, account] of [
  ["en", "Create account", "Check your email", "Verify your WordX email", "Email verified", "Sign in", "Your account"],
  ["tr", "Hesap oluştur", "E-postanı kontrol et", "WordX e-posta adresini doğrula", "E-posta doğrulandı", "Giriş yap", "Hesabın"],
] as const) {
  test(`${locale} signup requires email verification before sign-in`, async ({ page }) => {
    const email = `verification-${randomUUID()}@example.test`;
    const password = "SecureWordX123";
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`/${locale}/sign-up`);
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.locator("#confirmPassword").fill(password);
    await page.getByRole("button", { name: create }).click();
    await expect(page.getByRole("heading", { name: pending })).toBeFocused();
    await expectGuest(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter(item => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);

    let action: URL | undefined;
    await expect.poll(async () => {
      const response = await page.request.get(`/api/test/email-capture?recipient=${encodeURIComponent(email)}`);
      expect(response.status()).toBe(200);
      const { messages } = await response.json() as {
        messages: { purpose: string; subject: string; actionUrl: string }[];
      };
      const message = messages.find(item => item.purpose === "verification");
      if (message) action = new URL(message.actionUrl);
      return message?.subject;
    }).toBe(subject);
    if (!action) throw new Error("Missing verification link");
    expect(action.origin).toBe("http://127.0.0.1:3100");
    expect(action.pathname).toBe(`/${locale}/verify-email`);
    expect(action.searchParams.has("token")).toBe(true);

    const blocked = await page.request.post("/api/auth/sign-in/email", { data: { email, password } });
    expect(blocked.status()).toBe(403);
    await expectGuest(page);
    await page.goto(action.href);
    await expect(page.getByRole("heading", { name: verified })).toBeVisible();
    await expectGuest(page);
    await page.getByRole("main").getByRole("link", { name: signIn, exact: true }).click();
    await expect(page).toHaveURL(`/${locale}/sign-in`);
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: signIn }).click();
    await expect(page.getByRole("heading", { name: account })).toBeVisible();
    const session = await page.request.get("/api/auth/get-session");
    expect((await session.json()).user).toMatchObject({ email, emailVerified: true });
  });
}
