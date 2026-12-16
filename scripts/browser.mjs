import { resolve, sep } from "node:path";
import { existsSync } from "node:fs";

export const channel =
  process.env.BROWSER_CHANNEL ||
  (existsSync("/Applications/Google Chrome.app") ? "chrome" : undefined);
export const viewports = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [768, 1024],
  [390, 844],
  [375, 667],
];
export const origin = "https://site.test";

export async function serve(page, root) {
  const directory = resolve(root);
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = resolve(
      directory,
      "." + decodeURIComponent(url.pathname) + (url.pathname.endsWith("/") ? "index.html" : ""),
    );
    if (!file.startsWith(directory + sep) || !existsSync(file))
      return route.fulfill({ status: 404, body: "Not found" });
    return route.fulfill({ path: file });
  });
}
