import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DAILY_V1_WORDS } from "../src/content/word-packs/daily-v1";
import { selectDailyWords } from "../src/domain/daily-selection";

async function openAndSelect(page: Page, locale: "tr" | "en") {
  await page.goto(`/${locale}/daily`);
  const dateText = await page.locator(".daily-start .game-kicker span").nth(1).textContent();
  const date = dateText?.replace(" UTC", "") ?? "";
  const selection = selectDailyWords(DAILY_V1_WORDS, locale, new Date(`${date}T12:00:00.000Z`));
  return selection.wordIds.map((id) => DAILY_V1_WORDS.find((entry) => entry.id === id)!);
}

async function startOfficial(page: Page, locale: "tr" | "en") {
  await page.getByRole("button", { name: locale === "en" ? "Start official attempt" : "Resmî denemeyi başlat" }).click();
}

test("English Daily official attempt completes five server-selected rounds", async ({ page }) => {
  const words = await openAndSelect(page, "en");
  await startOfficial(page, "en");
  for (const [index, word] of words.entries()) {
    const input = page.getByRole("textbox", { name: "Your answer" });
    await input.fill(word.answerDisplay);
    await input.press("Enter");
    await expect(page.getByText("Correct", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: index === words.length - 1 ? "View results" : "Next round" }).click();
  }
  await expect(page.getByRole("heading", { name: "Daily complete" })).toBeVisible();
  await expect(page.locator(".round-list li")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Play Practice" })).toBeVisible();
});

test("Turkish Daily uses localized copy and server-authoritative answer checking", async ({ page }) => {
  const [word] = await openAndSelect(page, "tr");
  await startOfficial(page, "tr");
  const input = page.getByRole("textbox", { name: "Yanıtın" });
  await input.fill(word.answerDisplay);
  await input.press("Enter");
  await expect(page.getByText("Doğru", { exact: true })).toBeVisible();
});

test("active payload hides answers, wrong guesses stay active, and signed state resumes", async ({ page }) => {
  const [word] = await openAndSelect(page, "en");
  const responsePromise = page.waitForResponse((response) => response.url().endsWith("/api/daily") && response.request().method() === "POST");
  await startOfficial(page, "en");
  const startResponse = await responsePromise;
  const payload = await startResponse.text();
  expect(payload).not.toContain(word.answerDisplay);
  expect(payload).not.toContain("answerNormalized");

  const input = page.getByRole("textbox", { name: "Your answer" });
  await input.fill("wrong");
  await input.press("Enter");
  await expect(page.getByText("Not correct. Keep trying; the round remains active.")).toBeVisible();
  await expect(input).toBeEnabled();
  await page.getByRole("button", { name: "Reveal one letter" }).click();
  await expect(page.getByRole("button", { name: "The challenge Reveal has been used." })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Your answer" })).toBeFocused();
  await expect(page.getByText("Not correct. Keep trying; the round remains active.")).toBeVisible();
});

test("320px Daily layout has no overflow or serious accessibility violations", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAndSelect(page, "en");
  await startOfficial(page, "en");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
});
