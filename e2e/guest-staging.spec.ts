import { expect, test, type Page } from "@playwright/test";
import { developmentWords } from "../src/content/fixtures";
import { selectClassicWordsFromSeed, selectQuickRushWordsFromSeed } from "../src/domain/selection";

const seed = "guest-staging-seed";

function recordAccountRequests(page: Page) {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/auth") || path.startsWith("/api/account") || path.startsWith("/api/progress")) requests.push(path);
  });
  return requests;
}

test("guest-only navigation and direct account pages are safe in English and Turkish", async ({ page }) => {
  for (const locale of ["en", "tr"] as const) {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`/${locale}`);
    await expect(page.getByRole("navigation").getByRole("link", { name: locale === "en" ? "Play" : "Oyna", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: locale === "en" ? "Sign in" : "Giriş yap" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: locale === "en" ? "Create account" : "Hesap oluştur" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    await page.goto(`/${locale}/account`);
    await expect(page.getByText(locale === "en"
      ? "Accounts are temporarily unavailable in this public demo. All game modes remain playable without an account."
      : "Bu herkese açık demoda hesap özellikleri geçici olarak kullanılamıyor. Tüm oyun modları hesap olmadan oynanabilir.")).toBeVisible();
  }

  for (const path of ["/en/sign-in", "/en/sign-up", "/en/forgot-password", "/en/reset-password", "/en/verify-email", "/en/account/history", "/en/account/progress", "/en/account/privacy", "/en/account/security"]) {
    await page.goto(path);
    await expect(page.getByText("Accounts are temporarily unavailable in this public demo. All game modes remain playable without an account.")).toBeVisible();
  }
});

test("auth, account, reset, capture, and webhook endpoints cannot execute", async ({ request }) => {
  for (const path of ["/api/auth/sign-up/email", "/api/auth/sign-in/email", "/api/auth/request-password-reset", "/api/auth/reset-password"]) {
    const response = await request.post(path, { data: {} });
    expect(response.status()).toBe(503);
    expect(await response.json()).toEqual({ error: "ACCOUNTS_UNAVAILABLE" });
  }
  expect((await request.get("/api/account/export")).status()).toBe(503);
  expect((await request.post("/api/account/preferences", { data: {} })).status()).toBe(503);
  expect((await request.post("/api/account/delete", { data: {} })).status()).toBe(503);
  expect((await request.post("/api/account/sessions", { data: {} })).status()).toBe(503);
  expect((await request.get("/api/test/email-capture")).status()).toBe(404);
  expect((await request.post("/api/webhooks/resend", { data: {} })).status()).toBe(404);
});

test("English Classic completes without account or persistence requests", async ({ page }) => {
  const accountRequests = recordAccountRequests(page);
  await page.goto(`/en/play?seed=${seed}`);
  await page.getByRole("button", { name: "Start Classic" }).click();
  for (const [index, word] of selectClassicWordsFromSeed(developmentWords, "en", seed).entries()) {
    const input = page.getByRole("textbox", { name: "Your answer" });
    await input.fill(word.answerDisplay);
    await input.press("Enter");
    await page.getByRole("button", { name: index === 9 ? "View results" : "Next round" }).click();
  }
  await expect(page.getByRole("heading", { name: "Classic complete" })).toBeVisible();
  expect(accountRequests).toEqual([]);
});

test("Turkish Quick Rush completes without account or persistence requests", async ({ page }) => {
  const accountRequests = recordAccountRequests(page);
  await page.goto(`/tr/play?seed=${seed}`);
  await page.getByRole("button", { name: "Hızlı Seri'yi başlat" }).click();
  await page.getByRole("button", { name: "Hızlı Seri'yi başlat" }).click();
  const words = selectQuickRushWordsFromSeed(developmentWords, "tr", seed);
  for (const word of words) {
    const input = page.getByRole("textbox", { name: "Yanıtın" });
    await input.fill(word.answerDisplay);
    await input.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "Hızlı Seri tamamlandı" })).toBeVisible();
  expect(accountRequests).toEqual([]);
});

test("Daily Challenge and Practice remain guest-playable", async ({ page }) => {
  const accountRequests = recordAccountRequests(page);
  await page.goto("/en/daily");
  const date = (await page.locator(".daily-start .game-kicker span").nth(1).textContent())?.replace(" UTC", "") ?? "";
  await page.getByRole("button", { name: "Start official attempt" }).click();
  await expect(page.getByRole("textbox", { name: "Your answer" })).toBeFocused();
  await page.context().clearCookies();
  await page.evaluate((completionDate) => {
    localStorage.setItem("wordx:daily-progress:v1:en", JSON.stringify({
      schemaVersion: 1,
      completions: [{
        schemaVersion: 1,
        locale: "en",
        date: completionDate,
        challengeNumber: 1,
        score: 0,
        correctRounds: 0,
        timedOutRounds: 5,
        incorrectGuesses: 0,
        revealsUsed: 0,
        revealRound: null,
        bestCombo: 0,
        averageCorrectMilliseconds: null,
        completedAt: `${completionDate}T12:00:00.000Z`,
        rulesVersion: "daily-r1",
        contentVersion: "daily-v1",
        rounds: Array.from({ length: 5 }, (_, index) => ({
          wordId: `guest-word-${index}`,
          outcome: "timed-out",
          responseMilliseconds: 25_000,
          incorrectGuesses: 0,
          revealUsed: false,
          score: { base: 0, revealPenalty: 0, incorrectGuessPenalty: 0, timeBonus: 0, comboBonus: 0, riskMultiplier: 0, total: 0 },
        })),
      }],
    }));
  }, date);
  await page.goto("/en/daily");
  await page.getByRole("button", { name: "Play Practice" }).click();
  await expect(page.getByRole("textbox", { name: "Your answer" })).toBeFocused();
  expect(accountRequests).toEqual([]);
});
