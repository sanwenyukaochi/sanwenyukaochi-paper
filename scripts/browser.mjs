import { resolve, sep } from "node:path";
import { existsSync, statSync } from "node:fs";
import { outputPath } from "../src/lib/paths.ts";

export const channel =
  process.env.BROWSER_CHANNEL ||
  (existsSync("/Applications/Google Chrome.app") ? "chrome" : undefined);
export const contextOptions = Object.freeze({
  deviceScaleFactor: 1,
  timezoneId: "UTC",
  locale: "en-US",
  colorScheme: "light",
});
export const viewports = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [768, 1024],
  [390, 844],
  [375, 667],
];
export const origin = "https://site.test";
export const articlePath = "/blog/hexagonal-architecture-order-service-module-boundary/";

export async function serve(page, root) {
  const directory = resolve(root);
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = resolve(directory, outputPath(url.pathname));
    if (!file.startsWith(directory + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile())
      return route.fulfill({ status: 404, body: "Not found" });
    return route.fulfill({ path: file });
  });
}
