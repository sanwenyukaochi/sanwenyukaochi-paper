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
import sharp from "sharp";

test("production isolates local drafts, preview assets and scheduled content", async (t) => {
  mkdirSync(".reference", { recursive: true });
  const dir = mkdtempSync(resolve(".reference/build-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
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
  for (const [name, date, extra] of [
    ["draft/forgot", "2021-01-01", "draft: false"],
    ["release/flagged", "2021-01-01", "draft: true"],
    ["release/future", "2999-01-01", ""],
  ]) {
    write(
      "src/content/blog/" + name + ".md",
      "---\ntitle: " +
        marked +
        "\ndescription: unpublished\ndate: " +
        date +
        "\n" +
        extra +
        "\ntags: [" +
        marked +
        "]\n---\n" +
        marked,
    );
  }
  write(
    "src/content/blog/release/2026-01-01-中文测试.md",
    '---\ntitle: 中文测试\ndescription: Unicode route\ndate: 2026-01-01\ntags: [中文]\n---\n\n> [!TIP]\n> Hello\n\n<audio controls src="/audio/demo.mp3"></audio>\n',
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
  run("scripts/check-dist.mjs");
});
