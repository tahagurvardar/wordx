// Real guest UI, fixed seeds and paused browser timers. No account or database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PORTFOLIO_PLAYWRIGHT_MODULE || "playwright",
);
const root = fileURLToPath(new URL("../", import.meta.url));
const output = new URL("../docs/assets/screenshots/", import.meta.url);
const origin = "http://127.0.0.1:3142";
const viewport = { width: 1440, height: 900 };
await fs.mkdir(output, { recursive: true });
try {
  await fetch(origin);
  throw new Error("Capture port is already occupied");
} catch (error) {
  if (error.message === "Capture port is already occupied") throw error;
}
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3142",
  ],
  {
    cwd: root,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      WORDX_ENVIRONMENT: "local",
      WORDX_PUBLIC_ACCOUNTS_ENABLED: "false",
      WORDX_PUBLIC_URL: origin,
      BETTER_AUTH_URL: origin,
      WORDX_SESSION_SECRET: randomBytes(32).toString("hex"),
      WORDX_EMAIL_ADAPTER: "capture",
    },
  },
);
const serverErrors = [];
server.stderr.on("data", (data) => serverErrors.push(String(data)));
server.stdout.resume();
let browser;
const captures = [];
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null)
      throw new Error("Capture server exited before startup");
    try {
      if ((await fetch(`${origin}/en`)).ok) break;
    } catch {
      /* bounded startup */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (attempt === 59) throw new Error("Capture server startup timed out");
  }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  async function scene(file, route, act) {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      locale: "en-US",
      timezoneId: "UTC",
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(origin + route, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    // Keep the normal game duration; only screenshot wall-clock progression pauses.
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    if (act) await act(page);
    await page.getByRole("main").waitFor();
    const text = await page.locator("body").innerText();
    assert.doesNotMatch(text, /[\w.+-]+@[\w.-]+\.[a-z]{2,}|[A-Z]:[\\/]/i);
    assert.deepEqual(errors, []);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    const bytes = await page.screenshot({
      path: fileURLToPath(new URL(file, output)),
      animations: "disabled",
    });
    captures.push({
      file,
      route,
      viewport,
      seed: route.includes("seed=") ? "portfolio-v1" : null,
      state: "real guest interface; seeded gameplay with paused browser clock",
      errors,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
    console.log(`Captured ${file}`);
    await context.close();
  }
  await scene("landing-en.png", "/en");
  await scene("classic-en.png", "/en/play?seed=portfolio-v1", async (page) => {
    await page
      .getByRole("button", { name: "Start Classic", exact: true })
      .click();
    await page.getByRole("textbox", { name: "Your answer" }).waitFor();
    await page
      .getByRole("button", { name: "Reveal a letter", exact: true })
      .click();
  });
  await scene(
    "quick-rush-en.png",
    "/en/play?seed=portfolio-v1",
    async (page) => {
      await page
        .getByRole("button", { name: "Start Quick Rush", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Start Quick Rush", exact: true })
        .click();
      await page.getByRole("textbox", { name: "Your answer" }).waitFor();
    },
  );
  await scene("daily-challenge-en.png", "/en/daily", async (page) => {
    await page
      .getByRole("button", { name: "Start official attempt", exact: true })
      .click();
    await page.getByRole("textbox", { name: "Your answer" }).waitFor();
  });
  await fs.writeFile(
    new URL("capture-manifest.json", output),
    JSON.stringify(
      {
        applicationVersion: "1.0.0",
        mode: "local guest-only production build",
        captures,
        dailyBoundary:
          "Daily Challenge uses the real server UTC date and official content selection; its date and word may change on a later capture.",
        privacy:
          "No account, database, email or production user data. No mocked API responses or modified product DOM.",
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser?.close();
  server.kill();
}
