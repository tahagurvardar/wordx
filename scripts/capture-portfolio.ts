// Portfolio captures of the real guest UI from a local production build (run `npm run build`
// with WORDX_ENVIRONMENT=local and WORDX_PUBLIC_ACCOUNTS_ENABLED=false first). Gameplay is
// played through the actual UI with correct answers from the seeded selection; a fake browser
// clock spaces answers a few seconds apart so timing statistics are plausible. No account,
// database, mocked API response or edited DOM is used.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type Page } from "@playwright/test";
import { developmentWords } from "../src/content/fixtures";
import { DAILY_V1_WORDS } from "../src/content/word-packs/daily-v1";
import { selectDailyWords } from "../src/domain/daily-selection";
import { selectClassicWordsFromSeed, selectQuickRushWordsFromSeed } from "../src/domain/selection";

const root = path.resolve(__dirname, "..");
const output = path.join(root, "docs/assets/screenshots");
const origin = "http://127.0.0.1:3142";
const seed = "portfolio-v2";
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
type Locale = "en" | "tr";
const copy = {
  en: { answer: "Your answer", next: "Next round", results: "View results", official: "Start official attempt" },
  tr: { answer: "Yanıtın", next: "Sonraki tur", results: "Sonuçları gör", official: "Resmî denemeyi başlat" },
} as const;

interface Capture { file: string; route: string; locale: Locale; viewport: { width: number; height: number }; deviceScaleFactor: number; theme: string; seed: string | null; state: string; sha256: string }
const captures: Capture[] = [];

async function answer(page: Page, locale: Locale, value: string, thinkMs: number) {
  await page.clock.runFor(thinkMs);
  const input = page.getByRole("textbox", { name: copy[locale].answer });
  await input.fill(value);
  await input.press("Enter");
}

async function playClassic(page: Page, locale: Locale, rounds: number) {
  const words = selectClassicWordsFromSeed(developmentWords, locale, seed);
  for (const [index, word] of words.slice(0, rounds).entries()) {
    await answer(page, locale, word.answerDisplay, 4_000 + (index % 4) * 1_700);
    await page.getByRole("button", { name: index === words.length - 1 ? copy[locale].results : copy[locale].next }).click();
  }
}

async function scene(browser: Browser, file: string, options: {
  route: string; locale: Locale; viewport?: typeof desktop; scale?: number; theme?: "dark" | "light"; state: string;
  act?: (page: Page) => Promise<void>; fullPage?: boolean;
}) {
  const viewport = options.viewport ?? desktop;
  const scale = options.scale ?? 1;
  const theme = options.theme ?? "dark";
  const context = await browser.newContext({
    viewport, deviceScaleFactor: scale, isMobile: viewport === phone, hasTouch: viewport === phone,
    locale: options.locale === "tr" ? "tr-TR" : "en-US", timezoneId: "Europe/Istanbul", reducedMotion: "reduce",
  });
  await context.addInitScript((t) => {
    localStorage.setItem("wordx:preferences:v1", JSON.stringify({ theme: t, motion: "system" }));
    for (const id of ["classic", "rush", "daily"]) localStorage.setItem("wordx:tip-dismissed:" + id, "1");
  }, theme);
  const page = await context.newPage();
  await page.clock.install();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && !/status of 404/.test(message.text())) errors.push(message.text()); });
  await page.goto(origin + options.route, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  if (options.act) await options.act(page);
  await page.waitForTimeout(250);
  const text = await page.locator("body").innerText();
  assert.doesNotMatch(text, /[\w.+-]+@[\w.-]+\.[a-z]{2,}|[A-Z]:[\\/]/i, `${file}: private marker in page text`);
  assert.deepEqual(errors, [], `${file}: console errors`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${file}: horizontal overflow`);
  const bytes = await page.screenshot({ path: path.join(output, file), animations: "disabled", fullPage: options.fullPage ?? false });
  captures.push({
    file, route: options.route, locale: options.locale, viewport, deviceScaleFactor: scale, theme,
    seed: options.route.includes("seed=") ? seed : null, state: options.state, sha256: createHash("sha256").update(bytes).digest("hex"),
  });
  console.log(`Captured ${file}`);
  await context.close();
}

async function cover(browser: Browser) {
  // A composed cover image, separate from the app screens. It only frames real captures.
  const image = async (file: string) => `data:image/png;base64,${(await fs.readFile(path.join(output, file))).toString("base64")}`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;width:1600px;height:900px;background:#10151d;color:#f4efe4;font-family:"Segoe UI",system-ui,sans-serif;overflow:hidden;position:relative}
    body:before{content:"";position:absolute;inset:0;background:radial-gradient(900px 520px at 90% -10%,rgba(182,245,74,.12),transparent 70%),radial-gradient(700px 520px at -10% 40%,rgba(163,138,255,.10),transparent 70%)}
    .copy{position:absolute;left:80px;top:96px;width:470px}
    .eyebrow{color:#b6f54a;font:700 15px/1 "Segoe UI";letter-spacing:.16em;text-transform:uppercase}
    h1{font:700 104px/1 "Palatino Linotype",Palatino,Georgia,serif;margin:28px 0 0}
    h1 span{color:#b6f54a}
    p{color:#a9b1bd;font-size:22px;line-height:1.55;margin:28px 0 0}
    .chips{display:flex;gap:10px;margin-top:36px}.chips b{padding:8px 14px;border-radius:99px;border:1px solid #46536a;font-size:15px}
    .chips b:nth-child(1){color:#b6f54a}.chips b:nth-child(2){color:#a38aff}.chips b:nth-child(3){color:#ff8b76}
    .desk{position:absolute;left:600px;top:96px;width:860px;border-radius:18px;border:1px solid #2f3a4a;box-shadow:0 40px 90px rgba(0,0,0,.5)}
    .phone{position:absolute;left:1270px;top:300px;width:262px;height:540px;object-fit:cover;object-position:top;border-radius:32px;border:8px solid #222c3a;box-shadow:0 30px 70px rgba(0,0,0,.6)}
    .note{position:absolute;left:80px;bottom:56px;color:#7d8794;font-size:14px}
  </style></head><body>
    <div class="copy"><div class="eyebrow">WordX v2 · Lexical Arena</div><h1>WORD<span>X</span></h1>
    <p>An original bilingual word game in Turkish and English: three modes, server-verified signed-in play, and an accessible responsive interface.</p>
    <div class="chips"><b>Classic</b><b>Quick Rush</b><b>Daily Challenge</b></div></div>
    <img class="desk" src="${await image("hub-en-desktop.png")}"><img class="phone" src="${await image("classic-tr-mobile.png")}">
    <div class="note">Framed screenshots are unedited captures of the local production build. See capture-manifest.json.</div>
  </body></html>`;
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.setContent(html);
  const bytes = await page.screenshot({ path: path.join(root, "docs/assets/cover.png") });
  await page.close();
  return createHash("sha256").update(bytes).digest("hex");
}

async function main() {
  await fs.mkdir(output, { recursive: true });
  const occupied = await fetch(origin).then(() => true, () => false);
  assert.equal(occupied, false, "Capture port 3142 is already in use");
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3142"], {
    cwd: root, windowsHide: true, stdio: ["ignore", "ignore", "pipe"],
    env: {
      ...process.env, WORDX_ENVIRONMENT: "local", WORDX_PUBLIC_ACCOUNTS_ENABLED: "false", WORDX_PUBLIC_URL: origin,
      BETTER_AUTH_URL: origin, WORDX_SESSION_SECRET: randomBytes(32).toString("hex"), WORDX_EMAIL_ADAPTER: "capture",
    },
  });
  server.stderr?.resume();
  let browser: Browser | undefined;
  try {
    for (let attempt = 0; ; attempt++) {
      assert.equal(server.exitCode, null, "Capture server exited before startup");
      if (await fetch(`${origin}/en`).then((response) => response.ok, () => false)) break;
      assert.ok(attempt < 60, "Capture server startup timed out");
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    browser = await chromium.launch();
    const started = new Date();
    await scene(browser, "hub-en-desktop.png", { route: "/en", locale: "en", state: "hub, empty guest device", act: async (page) => {
      await page.locator(".daily-status:not([data-state=checking])").waitFor();
    } });
    await scene(browser, "hub-tr-desktop.png", { route: "/tr", locale: "tr", state: "Turkish hub", act: async (page) => {
      await page.locator(".daily-status:not([data-state=checking])").waitFor();
    } });
    await scene(browser, "classic-en-desktop.png", { route: `/en/play?start=classic&seed=${seed}`, locale: "en", state: "Classic round 3 after one Reveal", act: async (page) => {
      await playClassic(page, "en", 2);
      await page.clock.runFor(6_000);
      await page.getByRole("button", { name: "Reveal a letter", exact: true }).click();
    } });
    await scene(browser, "quick-rush-en-desktop.png", { route: `/en/play?start=rush&seed=${seed}`, locale: "en", state: "Quick Rush after three correct answers", act: async (page) => {
      for (const [index, word] of selectQuickRushWordsFromSeed(developmentWords, "en", seed).slice(0, 3).entries()) await answer(page, "en", word.answerDisplay, 3_000 + index * 1_500);
      await page.clock.runFor(1_000);
    } });
    await scene(browser, "daily-en-desktop.png", { route: "/en/daily", locale: "en", state: "official Daily for the server's UTC date, round 1", act: async (page) => {
      await page.getByRole("button", { name: copy.en.official, exact: true }).click();
      await page.getByRole("textbox", { name: copy.en.answer }).waitFor();
    } });
    await scene(browser, "classic-result-en-desktop.png", { route: `/en/play?start=classic&seed=${seed}`, locale: "en", state: "completed Classic, all rounds answered correctly", fullPage: true, act: async (page) => {
      await playClassic(page, "en", 10);
      await page.locator(".result-hero").waitFor();
    } });
    await scene(browser, "daily-result-tr-desktop.png", { route: "/tr/daily", locale: "tr", state: "completed official Daily (Turkish), answered in real time (server-clocked deadlines are never advanced)", act: async (page) => {
      const date = ((await page.locator(".daily-start .game-kicker span").nth(1).textContent()) ?? "").replace(" UTC", "");
      const words = selectDailyWords(DAILY_V1_WORDS, "tr", new Date(`${date}T12:00:00.000Z`)).wordIds.map((id) => DAILY_V1_WORDS.find((entry: { id: string }) => entry.id === id)!);
      await page.getByRole("button", { name: copy.tr.official, exact: true }).click();
      for (const [index, word] of words.entries()) {
        await page.getByRole("textbox", { name: copy.tr.answer }).waitFor();
        const input = page.getByRole("textbox", { name: copy.tr.answer });
        await input.fill(word.answerDisplay);
        await input.press("Enter");
        await page.locator(".resolution-panel").waitFor();
        await page.getByRole("button", { name: index === words.length - 1 ? copy.tr.results : copy.tr.next }).click();
      }
      await page.locator(".result-hero").waitFor();
    } });
    await scene(browser, "classic-tr-mobile.png", { route: `/tr/play?start=classic&seed=${seed}`, locale: "tr", viewport: phone, scale: 2, state: "Turkish Classic on a phone, round 1", act: async (page) => {
      await page.getByRole("textbox", { name: copy.tr.answer }).waitFor();
      await page.clock.runFor(9_000);
    } });
    await scene(browser, "hub-tr-mobile.png", { route: "/tr", locale: "tr", viewport: phone, scale: 2, state: "Turkish hub on a phone", act: async (page) => {
      await page.locator(".daily-status:not([data-state=checking])").waitFor();
    } });
    await scene(browser, "hub-en-light.png", { route: "/en", locale: "en", theme: "light", state: "hub in Paper light theme", act: async (page) => {
      await page.locator(".daily-status:not([data-state=checking])").waitFor();
    } });
    const coverSha = await cover(browser);
    await fs.writeFile(path.join(output, "capture-manifest.json"), JSON.stringify({
      applicationVersion: "2.0.0",
      commit,
      capturedAt: started.toISOString(),
      mode: "local guest-only production build, bundled Playwright Chromium, Europe/Istanbul timezone",
      captures,
      cover: { file: "../cover.png", sha256: coverSha, note: "Composed cover that frames hub-en-desktop.png and classic-tr-mobile.png; it is not an app screen." },
      timing: "Answers are typed through the real UI. A fake browser clock advances a few seconds between answers so timing statistics are plausible; scoring, timers and API responses are the product's own.",
      dailyBoundary: "Daily captures use the server's real UTC date and content; the puzzle changes on later captures.",
      privacy: "No account, database, email or production data. No mocked API responses or modified product DOM.",
    }, null, 2) + "\n");
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
