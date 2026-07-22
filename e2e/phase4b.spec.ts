import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DAILY_V1_WORDS } from "../src/content/word-packs/daily-v1";
import { selectDailyWords } from "../src/domain/daily-selection";

const password = "SecureWordX123";

async function signUp(page: Page, email: string) {
  await page.goto("/en/sign-up"); await page.waitForLoadState("networkidle");
  await page.getByLabel("Email").fill(email); await page.locator("#password").fill(password); await page.locator("#confirmPassword").fill(password);
  await page.getByRole("button", { name: "Create account" }).click(); await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await page.evaluate(async () => { await fetch("/api/auth/sign-out", { method: "POST" }); });
  await page.goto("/en/sign-in"); await page.waitForLoadState("networkidle"); await page.getByLabel("Email").fill(email); await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
}

test("authenticated export is private, versioned, downloadable JSON", async ({ page }) => {
  const email = "phase4b-export@example.test"; await signUp(page, email);
  const response = await page.evaluate(async () => { const value = await fetch("/api/account/export"); return { status: value.status, headers: Object.fromEntries(value.headers.entries()), body: await value.text() }; }); expect(response.status).toBe(200);
  expect(response.headers["content-type"]).toContain("application/json"); expect(response.headers["content-disposition"]).toContain("wordx-account-export-"); expect(response.headers["cache-control"]).toContain("no-store");
  const body = response.body; const document = JSON.parse(body) as { schemaVersion: number; account: { email: string } };
  expect(document).toMatchObject({ schemaVersion: 1, account: { email } }); expect(body).not.toContain("password"); expect(body).not.toContain("token");
});

test("account deletion requires confirmation and password reauthentication", async ({ page }) => {
  await signUp(page, "phase4b-delete@example.test"); await page.goto("/en/account/privacy");
  const open = page.getByRole("button", { name: "Continue to account deletion" }); await open.focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible(); await page.getByLabel("Confirm password").fill("WrongPassword123"); await page.getByLabel("I understand that this deletion is permanent.").check();
  await page.getByRole("button", { name: "Permanently delete my account" }).click(); await expect(page.locator("#delete-error")).toHaveText("Reauthentication failed.");
  await page.getByLabel("Confirm password").fill(password); await page.getByRole("button", { name: "Permanently delete my account" }).click();
  await expect(page.getByRole("heading", { name: "Account deleted" })).toBeVisible();
  expect(await page.evaluate(async () => (await fetch("/api/auth/get-session")).json())).toBeNull();
});

test("revoking another session preserves the current session and invalidates the other", async ({ browser, page }) => {
  const email = "phase4b-sessions@example.test"; await signUp(page, email);
  const other = await browser.newContext(); const otherPage = await other.newPage(); await otherPage.goto("/en/sign-in"); await otherPage.waitForLoadState("networkidle");
  await otherPage.getByLabel("Email").fill(email); await otherPage.locator("#password").fill(password); await otherPage.getByRole("button", { name: "Sign in" }).click(); await expect(otherPage.getByRole("heading", { name: "Your account" })).toBeVisible();
  await page.goto("/en/account/security"); expect(await page.locator(".session-list li").count()).toBeGreaterThanOrEqual(2); page.once("dialog", (dialog) => dialog.accept()); await page.getByRole("button", { name: "Revoke all other sessions" }).click(); await expect(page.getByRole("status")).toHaveText("All other sessions revoked.");
  await page.reload(); await expect(page.getByRole("heading", { name: "Security" })).toBeVisible();
  await otherPage.goto("/en/account"); await expect(otherPage).toHaveURL(/\/en\/sign-in\?returnTo=/); await other.close();
});

test("privacy, security, and empty progress stay accessible at 320px", async ({ page }) => {
  await signUp(page, "phase4b-mobile@example.test"); await page.setViewportSize({ width: 320, height: 740 }); await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["privacy", "security", "progress"]) {
    await page.goto(`/en/account/${path}`); expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const results = await new AxeBuilder({ page }).analyze(); expect(results.violations.filter((item) => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);
  }
  await expect(page.getByText("Complete a signed-in Classic, Quick Rush, or official Daily game to earn XP.")).toBeVisible();
});

test("an authenticated official Daily completion awards private progression", async ({ page }) => {
  await signUp(page, "phase4b-daily@example.test"); await page.goto("/en/daily");
  const dateText = await page.locator(".daily-start .game-kicker span").nth(1).textContent(); const date = dateText?.replace(" UTC", "") ?? "";
  const words = selectDailyWords(DAILY_V1_WORDS, "en", new Date(`${date}T12:00:00.000Z`)).wordIds.map((id) => DAILY_V1_WORDS.find((entry) => entry.id === id)!);
  await page.getByRole("button", { name: "Start official attempt" }).click();
  for (const [index, word] of words.entries()) { const input = page.getByRole("textbox", { name: "Your answer" }); await input.fill(word.answerDisplay); await input.press("Enter"); await page.getByRole("button", { name: index === words.length - 1 ? "View results" : "Next round" }).click(); }
  await expect(page.getByText("Progress saved to your account.")).toBeVisible();
  await page.goto("/en/account/progress"); await expect(page.getByText("Daily debut")).toBeVisible(); await expect(page.locator(".xp-list")).toContainText("Daily completion");
});
