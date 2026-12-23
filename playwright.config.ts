import { defineConfig } from "@playwright/test";
import { channel, contextOptions } from "./tests/helpers/browser.mjs";
export default defineConfig({
  globalSetup: "./tests/helpers/fixture-site.mjs",
  testDir: "tests/e2e",
  testMatch: "**/*.spec.ts",
  use: { channel, ...contextOptions, screenshot: "only-on-failure" },
  outputDir: "test-results/e2e",
});
