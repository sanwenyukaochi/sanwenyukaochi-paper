import { readFileSync } from "node:fs";
import type { PublicationPlan } from "../../scripts/build/publication-plan.ts";
import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { NAV_ITEMS, SITE } from "../../src/config/site.ts";
import { NAV_ITEMS as fixtureNavigation } from "../fixtures/site.ts";
import { pages } from "../fixtures/pages.mjs";
import { articlePath } from "../helpers/fixture-site.mjs";
import { serve, origin, viewports } from "../helpers/browser.mjs";

const layoutPaths = [
  "/blog/",
  "/pages/",
  articlePath,
  "/about/",
  "/books/",
  "/blog/contact-me/",
  "/blog/privacy_policy/",
  "/courses/",
  "/tutorials/",
  "/projects/",
  "/support/",
];

test.beforeEach(async ({ page }) => {
  await serve(page, process.env.UI_FIXTURE!);
});

async function checkLayout(page: Page, path: string) {
  const response = await page.goto(origin + path);
  expect(response?.ok(), path).toBeTruthy();
  const problems = await page.evaluate(() => {
    const issues: string[] = [];
    const brand = document.querySelector(".site-brand")!.getBoundingClientRect();
    const menu = document.querySelector("#site-navigation")!.getBoundingClientRect();
    if (menu.width && menu.left < brand.right && menu.top < brand.bottom)
      issues.push("brand overlaps menu");
    const title = document.querySelector(".home-intro h1");
    if (title && title.clientHeight > parseFloat(getComputedStyle(title).lineHeight) + 1)
      issues.push("wrapped wordmark");
    const elements = document.querySelectorAll(
      "h1, .post-card, .site-header__actions, .article, .site-footer, .home-intro__media, .sidebar-widget",
    );
    for (const el of elements) {
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)
        issues.push(el.className || el.tagName);
    }
    return issues;
  });
  expect(problems, path).toEqual([]);
  if (path === articlePath) {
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

const screenSizes = [...viewports, [320, 640], [640, 800], [641, 800], [1279, 800]];

async function checkHome(page: Page, width: number, height: number, links: typeof NAV_ITEMS) {
  await page.setViewportSize({ width, height });
  await checkLayout(page, "/");
  const nav = page.locator("#site-navigation");
  const actual = await nav.locator("a").evaluateAll((anchors) =>
    anchors.map((anchor) => ({
      label: anchor.textContent?.trim(),
      href: anchor.getAttribute("href"),
    })),
  );
  expect(actual).toEqual(links);
  if (width <= 640) {
    await expect(nav).toBeHidden();
    await page.getByLabel("Menu", { exact: true }).click();
    await expect(nav).toBeVisible();
    await page.locator("h1").click();
    await expect(nav).toBeHidden();
  } else {
    await expect(nav).toBeVisible();
  }
}

test("real build homepage and navigation fit every breakpoint", async ({ browser }) => {
  const page = await browser.newPage();
  try {
    await serve(page, "dist");
    for (const [width, height] of screenSizes) {
      await test.step("width " + width, async () => {
        await checkHome(page, width, height, NAV_ITEMS);
        await expect(page.locator(".home-intro h1")).toHaveText(SITE.title);
      });
    }
  } finally {
    await page.close();
  }
});

for (const [width, height] of screenSizes) {
  test("navigation and viewport " + width, async ({ page }) => {
    await checkHome(page, width, height, fixtureNavigation);
    const agents = page.getByRole("button", { name: "AI Agents" });
    await agents.click();
    await expect(page.getByRole("menuitem")).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(agents).toHaveAttribute("aria-expanded", "false");
    for (const path of layoutPaths) await checkLayout(page, path);
  });
}

test("a single book keeps its cover and title visible on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(origin + "/books/");
  const [book] = pages.books.books;
  const card = page.locator(".book-card");
  await expect(card).toHaveCount(1);
  const link = card.getByRole("link", { name: book.title });
  const cover = link.locator("img");
  await expect(cover).toHaveAttribute("src", book.image);
  await expect(cover).toBeVisible();
  await cover.evaluate((image: HTMLImageElement) => image.decode());
  await expect(link.getByRole("heading", { name: book.title })).toBeInViewport({ ratio: 1 });
});

for (const [path, items] of [
  ["/books/", pages.books.books],
  ["/courses/", pages.courses.courses],
] as const) {
  test("resource links open in new tabs on " + path, async ({ page, context }) => {
    await page.goto(origin + path);
    // New tabs receive a local response instead of fetching the external resource.
    await context.route("**/*", (route) =>
      route.fulfill({ contentType: "text/plain", body: "OK" }),
    );
    const cards = page.locator(".book-card, .course-card");
    await expect(cards).toHaveCount(items.length);
    for (const [index, item] of items.entries()) {
      const link = cards.nth(index).getByRole("link", { name: item.title });
      await expect(link).toHaveAttribute("href", item.url);
      await expect(link).toHaveAttribute("target", "_blank");
      const [popup] = await Promise.all([page.waitForEvent("popup"), link.click()]);
      await expect(popup).toHaveURL(item.url);
      await popup.close();
    }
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
  const host = new URL(origin).hostname;
  const search = page.waitForRequest((req) =>
    req.url().startsWith("https://www.google.com/search?"),
  );
  await input.press("Enter");
  expect(new URL((await search).url()).searchParams.get("q")).toBe(`site:${host} ${keywords}`);
});

test("article metadata, clipboard, RSS and privacy", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(origin + articlePath);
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

test("real build serves blog pagination and every published entry", async ({ browser }) => {
  const page = await browser.newPage();
  try {
    await serve(page, "dist");
    const plan: PublicationPlan = JSON.parse(readFileSync(".astro/publication.json", "utf8"));
    const paths = [];
    const details = new Set(plan.details.map(({ path }) => path));
    for (const route of plan.pages) {
      if (!route.startsWith("/blog/") || details.has(route)) continue;
      await page.goto(origin + route);
      await expect(page.locator("h1")).toHaveText("Blogs");
      paths.push(
        ...(await page
          .locator(".post-card h2 a")
          .evaluateAll((links) => links.map((a) => a.getAttribute("href")))),
      );
    }
    expect(paths).toEqual(
      plan.details.filter((item) => item.collection === "blog").map((item) => item.path),
    );
    for (const { path, title } of plan.details) {
      expect((await page.goto(origin + path))?.ok()).toBeTruthy();
      const heading = page.locator("article > h1");
      await expect(heading).toBeVisible();
      await expect(heading).toHaveText(title);
    }
  } finally {
    await page.close();
  }
});

test("short mobile viewports keep the last link reachable and restore focus", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(origin);
  const toggle = page.getByRole("button", { name: "Menu", exact: true });
  await toggle.click();
  const about = page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "About" });
  await about.focus();
  await expect(about).toBeInViewport({ ratio: 0.95 });
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(about).toBeHidden();
  const agents = page.getByRole("button", { name: "AI Agents" });
  await agents.press("ArrowDown");
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem").last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(agents).toBeFocused();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("navigation flows above the title and search works as a GET form", async ({ page }) => {
    for (const [width, height] of [
      [375, 667],
      [568, 320],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(origin + articlePath);
      const nav = page.getByRole("navigation", { name: "Main navigation" });
      const title = page.locator("h1");
      await expect(nav).toBeVisible();
      const box = (await nav.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual((await title.boundingBox())!.y);
      await title.scrollIntoViewIfNeeded();
      await expect(title).toBeInViewport();
      const form = page.getByRole("search");
      await expect(form).toHaveAttribute("action", "https://www.google.com/search");
      await expect(form.locator('[name="sitesearch"]')).toHaveValue("site.test");
    }
  });
});

test("preview privacy and automated accessibility checks", async ({ page }) => {
  for (const path of ["/", articlePath, "/404.html"]) {
    await page.goto(origin + path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect
      .soft(
        result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        path,
      )
      .toEqual([]);
  }
});

test("fixture resource budget and layout stability", async ({ page }) => {
  await page.addInitScript(() => {
    let shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if ("hadRecentInput" in entry && !entry.hadRecentInput && "value" in entry)
          shift += Number(entry.value);
      }
      document.documentElement.dataset.layoutShift = String(shift);
    }).observe({ type: "layout-shift", buffered: true });
  });
  for (const path of ["/", articlePath]) {
    await page.goto(origin + path);
    const metrics = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode()));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const bytes = performance
        .getEntriesByType("resource")
        .reduce((total, entry) => total + (entry as PerformanceResourceTiming).decodedBodySize, 0);
      return { bytes, shift: Number(document.documentElement.dataset.layoutShift ?? 0) };
    });
    expect(metrics.bytes).toBeGreaterThan(0);
    expect(metrics.bytes).toBeLessThan(512 * 1024);
    expect(metrics.shift).toBeLessThanOrEqual(0.1);
  }
});

test("keyboard skip link clears the sticky header", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 700 });
  await page.goto(origin + articlePath);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  const back = page.getByRole("link", { name: "Back to Blog" });
  await expect(back).toBeFocused();
  const header = (await page.getByRole("banner").boundingBox())!;
  expect((await back.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
});
