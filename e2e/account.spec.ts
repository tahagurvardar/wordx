import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { developmentWords } from "../src/content/fixtures";
import { selectClassicWordsFromSeed } from "../src/domain/selection";
import { selectQuickRushWordsFromSeed } from "../src/domain/selection";

test("protected account redirects, registration signs in, and sign-out restores guest navigation", async ({ page }) => {
  await page.goto("/en/account");
  await expect(page).toHaveURL(/\/en\/sign-in\?returnTo=/);
  await page.getByRole("link", { name: "Create account" }).last().click();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email").fill("browser-auth@example.test");
  await page.locator("#password").fill("SecureWordX123");
  await page.locator("#confirmPassword").fill("SecureWordX123");
  await expect(page.locator("#password")).toHaveValue("SecureWordX123");
  await expect(page.locator("#confirmPassword")).toHaveValue("SecureWordX123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByRole("link", { name: "Account" })).toBeVisible();
  const sessionResponse = await page.request.get("/api/auth/get-session");
  expect((await sessionResponse.json() as { user?: { email?: string } }).user?.email).toBe("browser-auth@example.test");
  await expect(page.getByText("browser-auth@example.test")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("a signed-in Classic completion appears in account history", async ({ page }) => {
  const email = "browser-progress@example.test";
  await page.goto("/en/sign-up");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email").fill(email);
  await page.locator("#password").fill("SecureWordX123");
  await page.locator("#confirmPassword").fill("SecureWordX123");
  await expect(page.locator("#password")).toHaveValue("SecureWordX123");
  await expect(page.locator("#confirmPassword")).toHaveValue("SecureWordX123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByRole("link", { name: "Account" })).toBeVisible();
  const sessionResponse = await page.request.get("/api/auth/get-session");
  expect((await sessionResponse.json() as { user?: { email?: string } }).user?.email).toBe(email);
  const seed = "signed-in-classic";
  await page.goto(`/en/play?seed=${seed}`);
  await page.getByRole("button", { name: "Start Classic" }).click();
  for (const [index, word] of selectClassicWordsFromSeed(developmentWords, "en", seed).entries()) {
    const input = page.getByRole("textbox", { name: "Your answer" });
    await input.fill(word.answerDisplay);
    await input.press("Enter");
    await page.getByRole("button", { name: index === 9 ? "View results" : "Next round" }).click();
  }
  await expect(page.getByText("Progress saved to your account.")).toBeVisible();
  await page.goto("/en/account/history?mode=classic&language=en");
  await expect(page.locator(".history-list li")).toHaveCount(1);
  await expect(page.locator(".history-list li").first()).toContainText("Classic");
  await page.goto("/en/account/progress");
  await expect(page.getByText("200", { exact: true })).toBeVisible();
  await expect(page.getByText("Perfect Classic")).toBeVisible();
});

test("account forms remain accessible at a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/tr/sign-up");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
});

test("Turkish registration, sign-out, and sign-in return to the private account", async ({ page }) => {
  const email = "browser-turkish@example.test";
  await page.goto("/tr/sign-up");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("E-posta").fill(email);
  await page.locator("#password").fill("SecureWordX123");
  await page.locator("#confirmPassword").fill("SecureWordX123");
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  await expect(page.getByRole("heading", { name: "Hesabın" })).toBeVisible();
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await page.goto("/tr/sign-in");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("E-posta").fill(email);
  await page.locator("#password").fill("SecureWordX123");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("heading", { name: "Hesabın" })).toBeVisible();
});

test("a signed-in Quick Rush completion appears in account history", async ({ page }) => {
  await page.goto("/en/sign-up");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email").fill("browser-quick-progress@example.test");
  await page.locator("#password").fill("SecureWordX123");
  await page.locator("#confirmPassword").fill("SecureWordX123");
  await expect(page.locator("#password")).toHaveValue("SecureWordX123");
  await expect(page.locator("#confirmPassword")).toHaveValue("SecureWordX123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByRole("link", { name: "Account" })).toBeVisible();
  const seed = "signed-in-quick-rush";
  await page.goto(`/en/play?seed=${seed}`);
  await page.getByRole("button", { name: "Start Quick Rush" }).click();
  await page.getByRole("button", { name: "Start Quick Rush" }).click();
  for (const word of selectQuickRushWordsFromSeed(developmentWords, "en", seed)) {
    const input = page.getByRole("textbox", { name: "Your answer" });
    await input.fill(word.answerDisplay);
    await input.press("Enter");
    if (word !== selectQuickRushWordsFromSeed(developmentWords, "en", seed).at(-1)) await expect(input).toBeEnabled();
  }
  await expect(page.getByText("Progress saved to your account.")).toBeVisible();
  await page.goto("/en/account/history?mode=quick-rush&language=en");
  await expect(page.locator(".history-list li")).toHaveCount(1);
  await expect(page.locator(".history-list li").first()).toContainText("Quick Rush");
  await page.goto("/en/account/progress");
  await expect(page.getByText("Rush completionist")).toBeVisible();
});
