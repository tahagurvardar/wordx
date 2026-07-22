import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { developmentWords } from "../src/content/fixtures";
import { selectQuickRushWordsFromSeed } from "../src/domain/selection";

const seed = "browser-quick-rush-seed";

async function openModeSelection(page: Page, locale: "tr" | "en") {
  await page.goto(`/${locale}/play?seed=${seed}`);
}

async function startQuickRush(page: Page, locale: "tr" | "en") {
  const startName = locale === "en" ? "Start Quick Rush" : "Hızlı Seri'yi başlat";
  await page.getByRole("button", { name: startName }).click();
  await page.getByRole("button", { name: startName }).click();
}

async function completePool(page: Page, locale: "tr" | "en") {
  const words = selectQuickRushWordsFromSeed(developmentWords, locale, seed);
  const inputName = locale === "en" ? "Your answer" : "Yanıtın";
  for (const word of words) {
    const input = page.getByRole("textbox", { name: inputName });
    await input.fill(word.answerDisplay);
    await input.press("Enter");
    if (word !== words.at(-1)) await expect(input).toBeEnabled();
  }
}

test("English Quick Rush happy path exhausts the deterministic pool", async ({ page }) => {
  await openModeSelection(page, "en");
  await startQuickRush(page, "en");
  await completePool(page, "en");
  await expect(page.getByRole("heading", { name: "Quick Rush complete" })).toBeFocused();
  await expect(page.getByText("All available words completed")).toBeVisible();
  await expect(page.locator(".round-list li")).toHaveCount(12);
});

test("Turkish Quick Rush happy path exhausts the deterministic pool", async ({ page }) => {
  await openModeSelection(page, "tr");
  await startQuickRush(page, "tr");
  await completePool(page, "tr");
  await expect(page.getByRole("heading", { name: "Hızlı Seri tamamlandı" })).toBeFocused();
  await expect(page.getByText("Tüm mevcut kelimeler tamamlandı")).toBeVisible();
});

test("keyboard Enter submits the focused Quick Rush answer", async ({ page }) => {
  await openModeSelection(page, "en");
  await startQuickRush(page, "en");
  const answer = selectQuickRushWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
  const input = page.getByRole("textbox", { name: "Your answer" });
  await expect(input).toBeFocused();
  await input.fill(answer);
  await input.press("Enter");
  await expect(page.getByText(/Correct\. You earned/)).toBeVisible();
});

test("incorrect guess stays active before a correct answer", async ({ page }) => {
  await openModeSelection(page, "en");
  await startQuickRush(page, "en");
  const input = page.getByRole("textbox", { name: "Your answer" });
  await input.fill("wrong");
  await input.press("Enter");
  await expect(page.getByText("Not correct. The session loses 2 seconds.")).toBeVisible();
  await expect(input).toBeEnabled();
  await input.fill(selectQuickRushWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay);
  await input.press("Enter");
  await expect(page.getByText(/Correct\. You earned/)).toBeVisible();
});

test("Skip announces its answer and one-second penalty", async ({ page }) => {
  await openModeSelection(page, "en");
  await startQuickRush(page, "en");
  const answer = selectQuickRushWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
  const skip = page.getByRole("button", { name: "Skip (−1 second)" });
  await skip.click();
  await expect(page.getByText(`Skipped answer: ${answer}. The session loses 1 second.`)).toBeVisible();
});

test("controlled clock expiry opens the final summary without a real wait", async ({ page }) => {
  await openModeSelection(page, "en");
  await page.clock.install();
  await startQuickRush(page, "en");
  await page.clock.fastForward(30_000);
  await expect(page.getByRole("heading", { name: "Quick Rush complete" })).toBeFocused();
  await expect(page.getByText("The shared timer expired")).toBeVisible();
});

test("Replay Same Seed reproduces the visible seed", async ({ page }) => {
  await openModeSelection(page, "en");
  await startQuickRush(page, "en");
  await completePool(page, "en");
  await page.getByRole("button", { name: "Replay same seed" }).click();
  await expect(page.locator(".seed-metric code")).toHaveText(seed);
});

test("same-tab Quick Rush recovery offers Resume", async ({ page }) => {
  await openModeSelection(page, "en");
  await startQuickRush(page, "en");
  await expect(page.getByRole("textbox", { name: "Your answer" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Start Quick Rush" }).click();
  await expect(page.getByRole("dialog", { name: "Saved Quick Rush" })).toBeVisible();
  await page.getByRole("button", { name: "Resume Quick Rush" }).click();
  await expect(page.getByRole("textbox", { name: "Your answer" })).toBeFocused();
});

test("320px Quick Rush reflows with reduced motion and no serious accessibility violations", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openModeSelection(page, "en");
  await startQuickRush(page, "en");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});
