import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { developmentWords } from "../src/content/fixtures";
import { selectClassicWordsFromSeed } from "../src/domain/selection";

const seed = "browser-classic-seed";

async function start(page: Page, locale: "tr" | "en") {
  await page.goto(`/${locale}/play?seed=${seed}`);
  await page.getByRole("button", { name: locale === "en" ? "Start Classic" : "Classic'i başlat" }).click();
}

async function completeSession(page: Page, locale: "tr" | "en") {
  const words = selectClassicWordsFromSeed(developmentWords, locale, seed);
  for (const [index, word] of words.entries()) {
    const input = page.getByRole("textbox", { name: locale === "en" ? "Your answer" : "Yanıtın" });
    await input.fill(word.answerDisplay);
    await input.press("Enter");
    await page.getByRole("button", {
      name:
        index === words.length - 1
          ? locale === "en" ? "View results" : "Sonuçları gör"
          : locale === "en" ? "Next round" : "Sonraki tur",
    }).click();
  }
}

test("English Classic happy path completes all ten rounds", async ({ page }) => {
  await start(page, "en");
  await completeSession(page, "en");
  await expect(page.getByRole("heading", { name: "Classic complete" })).toBeVisible();
  await expect(page.getByText(seed)).toBeVisible();
  await expect(page.locator(".round-list li")).toHaveCount(10);
});

test("Turkish Classic happy path completes all ten rounds", async ({ page }) => {
  await start(page, "tr");
  await completeSession(page, "tr");
  await expect(page.getByRole("heading", { name: "Classic tamamlandı" })).toBeVisible();
  await expect(page.locator(".round-list li")).toHaveCount(10);
});

test("keyboard Enter submits an answer", async ({ page }) => {
  await start(page, "en");
  const answer = selectClassicWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
  const input = page.getByRole("textbox", { name: "Your answer" });
  await expect(input).toBeFocused();
  await input.fill(answer);
  await input.press("Enter");
  await expect(page.getByText("Correct", { exact: true })).toBeVisible();
});

test("Reveal exposes one deterministic slot", async ({ page }) => {
  await start(page, "en");
  await expect(page.getByRole("img", { name: /0 of \d+ letters revealed/ })).toBeVisible();
  await page.getByRole("button", { name: "Reveal a letter" }).click();
  await expect(page.getByRole("img", { name: /1 of \d+ letters revealed/ })).toBeVisible();
});

test("Freeze activates once without a real-time wait", async ({ page }) => {
  await start(page, "en");
  const freeze = page.getByRole("button", { name: "Freeze for 5 seconds" });
  await freeze.click();
  await expect(freeze).toBeDisabled();
  await expect(page.getByText(/Freeze active: [1-5] seconds/)).toBeVisible();
});

test("Risk confirmation explains and activates the lock", async ({ page }) => {
  await start(page, "en");
  await page.getByRole("button", { name: "Risk Answer" }).click();
  await expect(page.getByRole("dialog", { name: "Activate Risk Answer?" })).toContainText(
    "A wrong answer immediately ends the round",
  );
  await page.getByRole("button", { name: "Activate Risk Answer" }).click();
  await expect(page.getByRole("button", { name: "Reveal a letter" })).toBeDisabled();
});

test("320px gameplay reflows and has no serious accessibility violations", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page, "en");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const transitionDuration = await page.locator(".classic-progress > span").evaluate(
    (element) => getComputedStyle(element).transitionDuration,
  );
  expect(Number.parseFloat(transitionDuration)).toBeLessThanOrEqual(0.00001);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
});
