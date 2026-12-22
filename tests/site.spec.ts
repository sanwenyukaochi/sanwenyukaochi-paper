import { test, expect, type Page } from "@playwright/test";
import { serve, origin, viewports } from "../scripts/browser.mjs";

const redisPost = "/blog/redis-stack-cluster-docker-compose/";
const layoutPaths = [
  "/blog/",
  "/pages/",
  redisPost,
  "/blog/agile-user-story-for-junior-developers/",
  "/blog/hexagonal-architecture-order-service-module-boundary/",
  "/about/",
  "/blog/contact-me/",
  "/blog/privacy_policy/",
  "/courses/",
  "/tutorials/",
  "/projects/",
  "/support/",
];

test.beforeEach(async ({ page }) => {
  await serve(page, "dist");
});

async function checkLayout(page: Page, path: string) {
  const response = await page.goto(origin + path);
  expect(response?.ok(), path).toBeTruthy();
  const problems = await page.evaluate(() => {
    const brand = document.querySelector(".site-brand")!.getBoundingClientRect();
    const menu = document.querySelector("#site-navigation")!.getBoundingClientRect();
    if (menu.width && menu.left < brand.right && menu.top < brand.bottom)
      return ["brand overlaps menu"];
    const title = document.querySelector(".home-intro h1");
    if (title && title.clientHeight > parseFloat(getComputedStyle(title).lineHeight) + 1)
      return ["wrapped wordmark"];
    const elements = document.querySelectorAll(
      "h1, .post-card, .site-header__actions, .article, .site-footer, .home-intro__media, .sidebar-widget",
    );
    return [...elements]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
      })
      .map((el) => el.className || el.tagName);
  });
  expect(problems, path).toEqual([]);
  if (path === redisPost) {
    const link = page.locator(".article-toc a").first();
    await link.click();
    await expect(page.locator("h2:target")).toBeInViewport();
    const gap = await page.evaluate(() => {
      const heading = document.querySelector("h2:target")!.getBoundingClientRect();
      return heading.top - document.querySelector(".site-header")!.getBoundingClientRect().bottom;
    });
    expect(gap, "TOC target below the sticky header").toBeGreaterThanOrEqual(0);
    const tablesFit = await page.locator(".article table").evaluateAll(
      (tables) =>
        tables.length > 0 &&
        tables.every((table) => {
          const container = table.parentElement!;
          const width = table.getBoundingClientRect().width;
          return (
            width >= container.clientWidth - 1 &&
            (width <= container.clientWidth + 1 || getComputedStyle(container).overflowX === "auto")
          );
        }),
    );
    expect(tablesFit, "full-width or horizontally scrollable tables").toBe(true);
  }
}

for (const [width, height] of viewports) {
  test("navigation and viewport " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await checkLayout(page, "/");
    const nav = page.locator("#site-navigation");
    await expect(nav.locator("a")).toHaveCount(8);
    if (width <= 640) {
      await expect(nav).toBeHidden();
      await page.getByLabel("Menu", { exact: true }).click();
      await expect(nav).toBeVisible();
      await page.locator("h1").click();
      await expect(nav).toBeHidden();
    }
    const agents = page.getByRole("button", { name: "AI Agents" });
    await agents.click();
    await expect(page.getByRole("menuitem")).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(agents).toHaveAttribute("aria-expanded", "false");
    for (const path of layoutPaths) await checkLayout(page, path);
  });
}

test("search by configured hostname, focus trap and escape", async ({ page }) => {
  await page.goto(origin);
  const button = page.getByRole("button", { name: "Search" });
  await button.click();
  const input = page.getByRole("searchbox");
  await expect(input).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByLabel("Close search")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Search", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  await button.click();
  const keywords = "Spring Boot";
  await input.fill(keywords);
  const host = await page.locator("form").getAttribute("data-host");
  const search = page.waitForRequest((req) =>
    req.url().startsWith("https://www.google.com/search?"),
  );
  await input.press("Enter");
  expect(new URL((await search).url()).searchParams.get("q")).toBe(`site:${host} ${keywords}`);
});

test("article metadata, clipboard, RSS and privacy", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(origin + redisPost);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator('link[type="text/markdown"]')).toHaveCount(1);
  await expect(page.locator('script[src*="disqus"],script[src*="googletagmanager"]')).toHaveCount(
    0,
  );
  await expect(page.locator(".site-rss-button")).toHaveAttribute("href", "/rss.xml");
  expect(
    JSON.parse(await page.locator('script[type="application/ld+json"]').innerText())["@type"],
  ).toBe("BlogPosting");
  const pre = page.locator("pre").first();
  await pre.hover();
  await pre.locator("button").click();
  await expect(pre.locator("button")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(
    await pre.locator("code").textContent(),
  );
});
