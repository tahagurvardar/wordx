import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

if (!base.webServer || Array.isArray(base.webServer)) throw new Error("Expected one isolated test server");

export default defineConfig({
  ...base,
  testDir: "./verification-e2e",
  webServer: {
    ...base.webServer,
    env: {
      ...base.webServer.env,
      WORDX_REQUIRE_EMAIL_VERIFICATION: "true",
    },
  },
});
