import { defineConfig } from "@playwright/test";
import { channel, contextOptions } from "./scripts/browser.mjs";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  use: { channel, ...contextOptions, screenshot: "only-on-failure" },
  outputDir: "test-results/e2e",
});
