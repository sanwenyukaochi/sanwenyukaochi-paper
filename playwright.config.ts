import { defineConfig } from "@playwright/test";
import { channel, contextOptions } from "./scripts/browser.mjs";
export default defineConfig({
  globalSetup: "./tests/fixture-site.mjs",
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  use: { channel, ...contextOptions, screenshot: "only-on-failure" },
  outputDir: "test-results/e2e",
});
