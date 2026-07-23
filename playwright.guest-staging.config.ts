import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "guest-staging.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report-guest-staging" }]],
  outputDir: ".playwright-artifacts-guest-staging",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium-guest-staging",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run db:test:exec -- npm run test:serve",
    url: "http://127.0.0.1:3100/en/play",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      WORDX_PUBLIC_ACCOUNTS_ENABLED: "false",
      NEXT_PUBLIC_WORDX_TEST_ROUND_SECONDS: "30",
      NEXT_PUBLIC_WORDX_TEST_QUICK_SECONDS: "30",
      NEXT_PUBLIC_WORDX_TEST_TRANSITION_MS: "0",
      WORDX_ENABLE_TEST_CLOCK: "1",
      WORDX_ALLOW_INSECURE_TEST_COOKIES: "1",
      NEXT_PUBLIC_WORDX_BROWSER_TEST: "1",
    },
  },
});
