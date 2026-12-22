import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// Critical-path smoke on the other engines plus a phone profile. The full suite
// (accounts, privacy, recovery) stays on desktop Chromium in playwright.config.ts.
export default defineConfig({
  ...base,
  testMatch: ["classic.spec.ts", "quick-rush.spec.ts", "daily.spec.ts", "arena.spec.ts"],
  outputDir: ".playwright-artifacts/cross-browser",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report/cross-browser" }]],
  projects: [
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
});
