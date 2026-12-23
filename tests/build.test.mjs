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
import { redirects } from "../src/lib/paths.ts";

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

test("clean checks Astro locks before removing unused directories", (t) => {
  const { path, write, run } = createProject(t, ["scripts/clean.mjs"]);
  const clean = () => run("scripts/clean.mjs");
  const lock = JSON.stringify({ pid: process.pid });
  write("dist/index.html", "preview");
  write(".astro/dev.json", "{}");
  assert.throws(clean, /Invalid Astro dev lock/);
  assert.ok(existsSync(path("dist/index.html")));

  write(".astro/dev.json", lock);
  write(".astro/preview.json", lock);
  clean();
  assert.ok(existsSync(path("dist/index.html")));
  assert.ok(existsSync(path(".astro/preview.json")));

  rmSync(path(".astro/preview.json"));
  clean();
  assert.ok(!existsSync(path("dist")));
  assert.ok(existsSync(path(".astro/dev.json")));

  rmSync(path(".astro/dev.json"));
  clean();
  assert.ok(!existsSync(path(".astro")));
});

function createProject(t, sources) {
  const dir = workspace(t);
  const path = (name) => resolve(dir, name);
  const write = (name, content) => {
    mkdirSync(dirname(path(name)), { recursive: true });
    writeFileSync(path(name), content);
  };
  for (const source of sources) {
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
      image: "/images/published.webp",
      date: "2026-01-01",
      updated: "2026-02-02",
      canonical: "https://example.org/original/",
      tags: ["中文", "Java", "java", "中文"],
      categories: ["Backend", " backend "],
    },
    [
      "> [!TIP]\n> **Try** it",
      "> [!WARNING] **Important** notice\n> Make a backup.",
      "> [!BOX-INFO]\n> Read **carefully**.\n>\n> Second paragraph.",
      "| A | B |\n|---|---|\n| 1 | 2 |",
      "> Normal",
      '<audio controls src="/audio/demo.mp3"></audio>',
      '<iframe title="Tutorials" src="https://www.youtube-nocookie.com/embed/videoseries?list=PLdemo" allowfullscreen></iframe>',
    ].join("\n\n"),
  );
  write("public/audio/demo.mp3", "sample");
  write(
    "src/content/trainings/java.md",
    serializeMarkdown(
      { title: "Java class", date: "2025-01-01" },
      "Read the **course** [notes](/about/).",
    ),
  );
  write(
    "src/content/trainings/future.md",
    serializeMarkdown({ ...hidden, date: "2999-01-01", draft: false }),
  );
  // Keep the tutorial list independent of posts excluded from this build.
  write("src/content/pages/tutorials.md", serializeMarkdown({ title: "Tutorials" }));
}

test("isolated production build", async (t) => {
  const { path, write, run } = createProject(t, [
    "src",
    "scripts",
    "package.json",
    "tsconfig.json",
    "astro.config.mjs",
    "public",
  ]);
  const draftPath = run("scripts/new-post.mjs", "私有草稿").trim();
  assert.match(draftPath, /^src\/content\/blog\/draft\/\d{4}-\d{2}-\d{2}-私有草稿\.md$/);
  writePosts(write);
  const image = await sharp({ create: { width: 100, height: 80, channels: 3, background: "red" } })
    .png()
    .toBuffer();
  write("raw-images/blog/draft/private.png", image);
  write("raw-images/published.png", image);
  const draftImages = ["images/blog/draft/private.webp", "preview-images/blog/draft/private.webp"];
  for (const file of draftImages) write(`public/${file}`, image);
  run("scripts/optimize-images.mjs", "--drafts");
  for (const file of draftImages) assert.ok(!existsSync(path(`public/${file}`)), file);
  run("scripts/optimize-images.mjs");
  for (const file of draftImages) assert.ok(existsSync(path(`.astro/${file}`)), file);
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
  await t.test("cards load the preview while article covers retain the full image", () => {
    assert.match(
      read("index.html"),
      /class="post-card__image" src="\/preview-images\/published.webp"/,
    );
    assert.match(page, /class="article__hero" src="\/images\/published.webp"/);
  });
  await t.test("production enables the configured integrations", () => {
    assert.match(page, /example-test\.disqus\.com/);
    assert.match(page, /googletagmanager\.com/);
  });

  await t.test("Markdown preserves alerts, inline formatting, ordinary quotes and media", () => {
    assert.match(page, /alert-tip/);
    assert.match(page, /<strong>Try<\/strong>/);
    assert.match(
      page,
      /class="alert__title"><strong>Important<\/strong> notice<\/p>\s*<p>Make a backup/,
    );
    assert.match(page, /class="box-shortcode info"><span class="icon-box"><svg/);
    assert.match(page, /<strong>carefully<\/strong>\.<\/p>\s*<p>Second paragraph\./);
    assert.match(page, /class="table-scroll"><table>/);
    assert.match(page, /<blockquote>\s*<p>Normal/);
    assert.match(page, /<audio controls/);
    assert.match(page, /<iframe title="Tutorials"/);
  });

  await t.test(
    "canonical and article metadata agree across formats without moving the local URL",
    () => {
      assert.match(page, /rel="canonical" href="https:\/\/example\.org\/original\/"/);
      assert.match(page, /property="article:modified_time" content="2026-02-02T00:00:00\.000Z"/);
      assert.match(page, /property="article:section" content="blog"/);
      assert.equal(page.match(/property="article:tag"/g)?.length, 2);
      assert.match(read("blog/中文测试.md"), /Canonical: https:\/\/example\.org\/original\//);
      assert.match(read("llms.txt"), /## Programmatic access/);
      assert.ok(decodeURI(read("llms.txt")).includes("https://site.test/blog/中文测试.md"));
    },
  );

  await t.test("collection indexes and feeds use public entries and plain text excerpts", () => {
    for (const [section, url] of [
      ["pages", "/about/"],
      ["trainings", "/trainings/java/"],
    ]) {
      const html = read(section + "/index.html");
      assert.ok(html.includes('href="' + url + '"'));
      assert.match(html, /class="eyebrow">Browse</);
      const xml = read(section + "/rss.xml");
      assert.ok(xml.includes("<link>https://site.test/" + section + "/</link>"));
      assert.ok(xml.includes("<link>https://site.test" + url + "</link>"));
      assert.ok(!xml.includes("/trainings/example/"));
    }
    assert.match(read("trainings/index.html"), /<p>Read the course notes\.<\/p>/);
    assert.match(read("trainings/rss.xml"), /<description>Read the course notes\.<\/description>/);
  });

  await t.test(
    "legacy and first-page URLs point to canonical lists and stay out of the sitemap",
    () => {
      const sitemap = read("sitemap-0.xml");
      const aliases = {
        ...redirects,
        "/blog/page/1/": "/blog/",
        "/tags/中文/page/1/": "/tags/中文/",
      };
      for (const [alias, target] of Object.entries(aliases)) {
        const html = read(alias.slice(1) + "index.html");
        assert.match(html, /http-equiv="refresh"/i);
        assert.ok(decodeURI(html).includes("https://site.test" + target), alias);
        assert.ok(!decodeURI(sitemap).includes("https://site.test" + alias + "</loc>"), alias);
      }
    },
  );

  await t.test("labels keep the first spelling and order across HTML and Markdown", () => {
    const home = read("index.html");
    assert.match(home, />#Java<\/a>/);
    assert.match(home, />Backend<\/a>/);
    assert.doesNotMatch(home, />(#java|backend)<\/a>/);
    assert.doesNotMatch(page, />java<\/a>/);
    assert.match(read("blog/中文测试.md"), /Topics: 中文, Java \| Canonical:/);
  });

  await t.test("each feed has its own title and lists each post once", () => {
    const parser = new XMLParser({ isArray: (name) => name === "item", ignoreAttributes: false });
    const root = parser.parse(read("rss.xml")).rss.channel;
    assert.equal(root.title, SITE.title);
    assert.equal(root.item.filter((item) => item.title === "中文测试").length, 1);
    assert.ok(root.item.some((item) => item.link === "https://site.test/about/"));
    assert.ok(root.item.some((item) => item.link === "https://site.test/trainings/java/"));
    for (const [section, title] of [
      ["blog/", "Blogs"],
      ["tags/中文/", "中文"],
      ["tags/java/", "Java"],
      ["categories/backend/", "Backend"],
    ]) {
      const file = section + "rss.xml";
      const { channel } = parser.parse(read(file)).rss;
      assert.equal(channel.title, title + " on " + SITE.title, file);
      assert.equal(decodeURI(channel.link), "https://site.test/" + section, file);
      assert.equal(channel["atom:link"]["@_href"], channel.link + "rss.xml", file);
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
