import { defineConfig } from "@playwright/test";
import { channel } from "./scripts/browser.mjs";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  use: { channel, timezoneId: "UTC", locale: "en-US", screenshot: "only-on-failure" },
  outputDir: "test-results/e2e",
});
