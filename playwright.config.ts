import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  outputDir: ".playwright-artifacts",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/en/play",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_WORDX_TEST_ROUND_SECONDS: "30",
      NEXT_PUBLIC_WORDX_TEST_QUICK_SECONDS: "30",
      NEXT_PUBLIC_WORDX_TEST_TRANSITION_MS: "0",
    },
  },
});
