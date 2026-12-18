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

const privateMarker = "private-sentinel";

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

function createProject(t) {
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
      stdio: "pipe",
      env: {
        ...process.env,
        CONTEXT: "production",
        SITE_URL: "https://site.test",
        PUBLIC_GA_MEASUREMENT_ID: "G-DEMO",
        PUBLIC_DISQUS_SHORTNAME: "example-test",
      },
      encoding: "utf8",
    });
  return { path, write, run };
}

function writePosts(write) {
  const post = (name, data, body) =>
    write("src/content/blog/" + name + ".md", serializeMarkdown(data, body));
  const draft = readMarkdown("tests/fixtures/example-draft.md");
  assert.equal(draft.data.draft, true);
  const hidden = { ...draft.data, title: privateMarker, tags: [privateMarker] };
  const body = privateMarker + "\n\n" + draft.body;
  post("draft/forgot", { ...hidden, draft: false }, body);
  post("release/flagged", hidden, body);
  post("release/future", { ...hidden, draft: undefined, date: "2999-01-01" }, body);
  post(
    "release/2026-01-01-中文测试",
    {
      title: "中文测试",
      description: "Unicode route",
      date: "2026-01-01",
      tags: ["中文", "Java", "java", "中文"],
      categories: ["Backend", " backend "],
    },
    [
      "> [!TIP]\n> **Try** it",
      "> Normal",
      '<audio controls src="/audio/demo.mp3"></audio>',
      '<iframe title="Tutorials" src="https://www.youtube-nocookie.com/embed/videoseries?list=PLdemo" allowfullscreen></iframe>',
    ].join("\n\n"),
  );
  write("public/audio/demo.mp3", "sample");
  // The real tutorials page links to a post excluded from this isolated build.
  write("src/content/pages/tutorials.md", serializeMarkdown({ title: "Tutorials" }));
}

test("isolated production build", async (t) => {
  const { path, write, run } = createProject(t);
  const draftPath = run("scripts/new-post.mjs", "私有草稿").trim();
  assert.match(draftPath, /^src\/content\/blog\/draft\/\d{4}-\d{2}-\d{2}-私有草稿\.md$/);
  writePosts(write);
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
  const read = (file) => readFileSync(path("dist/" + file), "utf8");

  await t.test("drafts, preview assets and scheduled posts stay private", () => {
    for (const file of readdirSync(path("dist"), { recursive: true })) {
      assert.doesNotMatch(file, /private|forgot|flagged|future|私有草稿/);
      if (!/\.(html|xml|md|txt)$/.test(file)) continue;
      const content = read(file);
      assert.ok(!content.includes(privateMarker) && !content.includes("私有草稿"), file);
    }
    run("scripts/check-dist.mjs");
  });

  const page = read("blog/中文测试/index.html");
  await t.test("production enables the configured integrations", () => {
    assert.match(page, /example-test\.disqus\.com/);
    assert.match(page, /googletagmanager\.com/);
  });

  await t.test("Markdown preserves alerts, inline formatting, ordinary quotes and media", () => {
    assert.match(page, /alert-tip/);
    assert.match(page, /<strong>Try<\/strong>/);
    assert.match(page, /<blockquote>\s*<p>Normal/);
    assert.match(page, /<audio controls/);
    assert.match(page, /<iframe title="Tutorials"/);
  });

  await t.test("labels keep the first spelling and order across HTML and Markdown", () => {
    const home = read("index.html");
    assert.match(home, />#Java<\/a>/);
    assert.match(home, />Backend<\/a>/);
    assert.doesNotMatch(home, />(#java|backend)<\/a>/);
    assert.doesNotMatch(page, />java<\/a>/);
    assert.match(read("blog/中文测试.md"), /Topics: 中文, Java \| Canonical:/);
  });

  await t.test("each feed has its own title and lists each post once", () => {
    const parser = new XMLParser({ isArray: (name) => name === "item" });
    for (const [section, title] of [
      ["", SITE.title],
      ["blog/", "Blogs"],
      ["tags/中文/", "中文"],
      ["tags/java/", "Java"],
      ["categories/backend/", "Backend"],
    ]) {
      const file = section + "rss.xml";
      const { channel } = parser.parse(read(file)).rss;
      assert.equal(channel.title, title, file);
      assert.deepEqual(
        channel.item.map((item) => item.title),
        ["中文测试"],
        file,
      );
    }
  });

  await t.test("the build check rejects missing manifest icons and directory links", () => {
    const manifest = JSON.parse(read("site.webmanifest"));
    manifest.icons.push({ src: "missing.png" });
    manifest.start_url = "/images";
    write("dist/site.webmanifest", JSON.stringify(manifest));
    assert.throws(
      () => run("scripts/check-dist.mjs"),
      (error) => {
        assert.match(error.stderr, /site\.webmanifest → missing\.png/);
        assert.match(error.stderr, /site\.webmanifest → images/);
        return true;
      },
    );
  });
});
