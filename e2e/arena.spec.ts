import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

async function seriousAxe(page: import("@playwright/test").Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical").map((violation) => violation.id);
}

test("keyboard-only player reaches Classic gameplay from the hub in one action", async ({ page, browserName }) => {
  // WebKit's default keyboard mode never moves focus to links (verified: neither Tab nor Alt+Tab on the
  // Windows build), so link-only keyboard flow is asserted in Chromium and Firefox.
  test.skip(browserName === "webkit", "WebKit does not tab to links by default");
  await page.goto("/en");
  await expect(page.getByRole("region", { name: "Your practice on this device" })).toHaveCount(1);
  const cta = page.getByRole("link", { name: "Play Classic now" });
  for (let i = 0; i < 20 && !(await cta.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(cta).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Your answer" })).toBeFocused();
  await expect(page.getByText("Round 1 of 10")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/play$/);
});

test("phone layout keeps clue, answer field and actions visible without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const [path, name] of [["/tr/play?start=classic", "Yanıtın"], ["/en/play?start=rush", "Your answer"]] as const) {
    await page.goto(path);
    const input = page.getByRole("textbox", { name });
    await expect(input).toBeFocused();
    const layout = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const hud = box(".game-hud"), clue = box(".clue-text"), field = box(".answer-entry input");
      return { overflow: document.documentElement.scrollWidth - innerWidth, hudPosition: getComputedStyle(document.querySelector(".game-hud")!).position, hudBottom: hud.bottom, clueTop: clue.top, fieldBottom: field.bottom, fieldHeight: field.height };
    });
    expect(layout.overflow).toBeLessThanOrEqual(0);
    expect(layout.hudPosition).toBe("static");
    expect(layout.hudBottom).toBeLessThanOrEqual(layout.clueTop);
    expect(layout.fieldHeight).toBeGreaterThanOrEqual(44);
    await input.scrollIntoViewIfNeeded();
    await expect(input).toBeInViewport();
    expect(await seriousAxe(page)).toEqual([]);
  }
});

test("settings persist the theme and the hub shows honest guest state", async ({ page }) => {
  await page.goto("/en/settings");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("radio", { name: "Paper light" }).check();
  await expect(page.getByText("Saved on this device.")).toBeVisible();
  await page.goto("/tr");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("region", { name: "Bu cihazdaki alıştırman" })).toHaveCount(1);
  await expect(page.getByText(/Bu cihazda henüz alıştırma oyunu yok/)).toBeVisible();
  await expect(page.locator(".daily-status")).not.toHaveAttribute("data-state", "checking");
  await expect(page.getByText(/00:00 UTC/)).toBeVisible();
  expect(await seriousAxe(page)).toEqual([]);
});

test("new Lexical Arena pages have no serious or critical axe findings in either language", async ({ page }) => {
  for (const path of ["/en", "/tr/progress", "/en/settings", "/tr/how-to-play", "/en/play", "/en/no-such-word"]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    expect(await seriousAxe(page), path).toEqual([]);
  }
});
