import { chromium } from "@playwright/test";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import sharp from "sharp";
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { channel, contextOptions, origin, serve, viewports } from "../helpers/browser.mjs";

const selectors =
  ".site-header,.site-brand,header nav,.site-header__actions,main,h1,.post-card,.list-sidebar,.article-toc,.article__hero,.article table,.article pre,.alert,.box-shortcode,.book-card,.course-card,.pagination,.site-footer,.search-modal__dialog,.site-agents__menu";
async function capture(page, path, action) {
  const response = await page.goto(origin + path);
  if (!response.ok()) throw Error("Missing " + path);
  if (action)
    await page
      .locator(
        {
          search: "[data-search-open]",
          menu: "[data-menu-toggle]",
          agents: "[data-agents-toggle]",
        }[action],
      )
      .click();
  const boxes = await page.evaluate(async (selector) => {
    await document.fonts.ready;
    const images = [...document.images];
    for (const img of images) img.loading = "eager";
    await Promise.all(images.map((img) => img.decode()));
    if (document.documentElement.scrollWidth > innerWidth + 1) throw Error("Page overflow");
    return Array.from(document.querySelectorAll(selector), (element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x, y, width, height].map((n) => Math.round(n * 100) / 100);
    });
  }, selectors);
  return { boxes, png: await screenshot(page) };
}

async function screenshot(page) {
  const options = { fullPage: true, animations: "disabled", caret: "hide" };
  const { width, height } = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }));
  // At DPR 1 Chrome can repeat the top of a long page after 16,384 pixels.
  const maxHeight = 16384;
  if (height <= maxHeight) return page.screenshot(options);

  const tiles = [];
  for (let y = 0; y < height; y += maxHeight) {
    const clip = { x: 0, y, width, height: Math.min(maxHeight, height - y) };
    const input = await page.screenshot({ ...options, clip });
    tiles.push({ input, left: 0, top: y });
  }
  return sharp({ create: { width, height, channels: 3, background: "white" } })
    .composite(tiles)
    .png()
    .toBuffer();
}
function diff(expected, actual, file) {
  const a = PNG.sync.read(expected.png),
    b = PNG.sync.read(actual.png);
  const { width, height } = a;
  const actualCoordinates = actual.boxes.flat();
  const shift =
    expected.boxes.length === actual.boxes.length
      ? Math.max(0, ...expected.boxes.flat().map((v, i) => Math.abs(v - actualCoordinates[i])))
      : Infinity;
  if (width !== b.width || height !== b.height)
    return { ratio: 1, shift, dimensions: [width, height, b.width, b.height] };
  const delta = new PNG({ width, height });
  const pixels = pixelmatch(a.data, b.data, delta.data, width, height, { threshold: 0.1 });
  if (pixels) writeFileSync(file + "-diff.png", PNG.sync.write(delta));
  return { ratio: pixels / (width * height), shift, pixels };
}
export async function compare({ cases, reference, actual, out, update = false }) {
  if (update && process.env.CI) throw Error("Cannot update baselines in CI");
  const browser = await chromium.launch({ channel });
  const results = [];
  mkdirSync(out, { recursive: true });
  const baseline = "tests/baselines";
  if (update) mkdirSync(baseline, { recursive: true });
  try {
    const pending = [...viewports];
    async function worker() {
      while (pending.length) {
        const [width, height] = pending.shift();
        const options = { ...contextOptions, viewport: { width, height } };
        const page = await browser.newPage(options);
        await serve(page, actual);
        const control = reference ? await browser.newPage(options) : null;
        if (control) await serve(control, reference);
        for (const [name, path, action] of cases) {
          if (action === "menu" && width > 640) continue;
          const id = name + "-" + width;
          const file = out + "/" + id;
          const base = baseline + "/" + id;
          const shot = await capture(page, path, action);
          rmSync(file + "-diff.png", { force: true });
          writeFileSync(file + ".png", shot.png);
          if (update) {
            writeFileSync(base + ".png", shot.png);
            writeFileSync(base + ".json", JSON.stringify(shot.boxes) + "\n");
            continue;
          }
          if (!control && !existsSync(base + ".png")) throw Error("Missing baseline: " + id);
          const expected = control
            ? await capture(control, path, action)
            : {
                png: readFileSync(base + ".png"),
                boxes: JSON.parse(readFileSync(base + ".json", "utf8")),
              };
          if (control) writeFileSync(file + "-hugo.png", expected.png);
          const stats = diff(expected, shot, file);
          const result = { id, ...stats, pass: stats.ratio <= 0.001 && stats.shift <= 1 };
          results.push(result);
          if (!result.pass) console.error(id, stats);
        }
        await page.close();
        await control?.close();
      }
    }
    await Promise.all([worker(), worker()]);
    writeFileSync(
      out + "/results.json",
      JSON.stringify({ version: browser.version(), results }, null, 2),
    );
    if (update) console.log("Updated selected baselines");
    else console.log("Passed", results.filter((r) => r.pass).length, "/", results.length);
    if (results.some((r) => !r.pass)) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
if (import.meta.main) {
  const update = process.argv.includes("--update");
  if (process.argv.includes("--fixtures")) {
    const { default: setup, articlePath } = await import("../helpers/fixture-site.mjs");
    const cleanup = setup();
    try {
      await compare({
        actual: process.env.UI_FIXTURE,
        out: "test-results/fixtures",
        update,
        cases: [["fixture", articlePath]],
      });
    } finally {
      cleanup();
    }
  } else {
    const { details } = JSON.parse(readFileSync(".astro/publication.json", "utf8"));
    const post = details.findLast((item) => item.collection === "blog")?.path;
    await compare({
      actual: "dist",
      out: "test-results/personal",
      update,
      cases: [
        ["home", "/"],
        ["blog", "/blog/"],
        ...(post ? [["post", post]] : []),
        ["about", "/about/"],
        ["search", "/", "search"],
        ["mobile", "/", "menu"],
      ],
    });
  }
}
