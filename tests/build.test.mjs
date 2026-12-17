import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { XMLParser } from "fast-xml-parser";
import sharp from "sharp";
import { readMarkdown, serializeMarkdown } from "../scripts/articles.mjs";
import { SITE } from "../src/config.ts";

function workspace(t) {
  mkdirSync(".reference", { recursive: true });
  const dir = mkdtempSync(resolve(".reference/build-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("Markdown round trips preserve horizontal rules in the body", (t) => {
  const file = resolve(workspace(t), "post.md");
  const data = { title: "Example: 甲", date: "2026-01-01" };
  const body = "Before\n\n---\n\nAfter\n";
  writeFileSync(file, serializeMarkdown(data, body));
  assert.deepEqual(readMarkdown(file), { data, body });
});

test("production isolates local drafts, preview assets and scheduled content", async (t) => {
  const dir = workspace(t);
  const path = (name) => resolve(dir, name);
  const write = (name, content) => {
    mkdirSync(dirname(path(name)), { recursive: true });
    writeFileSync(path(name), content);
  };
  for (const source of [
    "src",
    "scripts",
    "package.json",
    "tsconfig.json",
    "astro.config.mjs",
    "public",
  ]) {
    cpSync(source, path(source), {
      recursive: true,
      filter: (name) =>
        !name.includes("/draft") &&
        !name.startsWith("src/content/blog/") &&
        !name.startsWith("public/images") &&
        !name.startsWith("public/preview-images"),
    });
  }
  const run = (file, ...args) =>
    execFileSync(process.execPath, [file, ...args], {
      cwd: dir,
      env: {
        ...process.env,
        CONTEXT: "production",
        SITE_URL: "https://site.test",
        PUBLIC_GA_MEASUREMENT_ID: "G-DEMO",
        PUBLIC_DISQUS_SHORTNAME: "example-test",
      },
      encoding: "utf8",
    });
  const draftPath = run("scripts/new-post.mjs", "私有草稿").trim();
  assert.match(draftPath, /draft\/\d{4}-\d{2}-\d{2}-私有草稿.md/);
  const marked = "private-sentinel";
  for (const [name, date, draft] of [
    ["draft/forgot", "2021-01-01", false],
    ["release/flagged", "2021-01-01", true],
    ["release/future", "2999-01-01"],
  ]) {
    write(
      "src/content/blog/" + name + ".md",
      serializeMarkdown(
        { title: marked, description: "unpublished", date, draft, tags: [marked] },
        marked,
      ),
    );
  }
  write(
    "src/content/blog/release/2026-01-01-中文测试.md",
    '---\ntitle: 中文测试\ndescription: Unicode route\ndate: 2026-01-01\ntags: [中文, Java, java, 中文]\n---\n\n> [!TIP]\n> Hello\n\n<audio controls src="/audio/demo.mp3"></audio>\n',
  );
  write("public/audio/demo.mp3", "sample");
  write("src/content/pages/tutorials.md", "---\ntitle: Tutorials\n---\n");
  const image = await sharp({ create: { width: 100, height: 80, channels: 3, background: "red" } })
    .png()
    .toBuffer();
  write("raw-images/blog/draft/private.png", image);
  write("raw-images/published.png", image);
  run("scripts/optimize-images.mjs", "--drafts");
  assert.ok(existsSync(path("public/images/blog/draft/private.webp")));
  run("scripts/optimize-images.mjs");
  const meta = await sharp(path("public/preview-images/published.webp")).metadata();
  assert.deepEqual([meta.width, meta.height], [600, 340]);
  run(resolve("node_modules/astro/bin/astro.mjs"), "build");
  for (const file of readdirSync(path("dist"), { recursive: true })) {
    assert.doesNotMatch(file, /private|forgot|flagged|future|私有草稿/);
    if (/\.(html|xml|md|txt)$/.test(file))
      assert.ok(!readFileSync(path("dist/" + file), "utf8").includes(marked), file);
  }
  const page = readFileSync(path("dist/blog/中文测试/index.html"), "utf8");
  assert.match(page, /example-test\.disqus\.com/);
  assert.match(page, /googletagmanager\.com/);
  assert.match(page, /alert-tip/);
  assert.match(page, /<audio/);
  const parser = new XMLParser({ isArray: (name) => name === "item" });
  for (const [section, title] of [
    ["", SITE.title],
    ["blog/", "Blogs"],
    ["tags/中文/", "中文"],
    ["tags/java/", "Java"],
  ]) {
    const xml = readFileSync(path("dist/" + section + "rss.xml"), "utf8");
    const { channel } = parser.parse(xml).rss;
    assert.equal(channel.title, title);
    assert.deepEqual(
      channel.item.map((item) => item.title),
      ["中文测试"],
    );
  }
  run("scripts/check-dist.mjs");
});
