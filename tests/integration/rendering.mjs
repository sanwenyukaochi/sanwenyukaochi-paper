import assert from "node:assert/strict";
import { SITE } from "../fixtures/site.ts";
import { XMLParser } from "fast-xml-parser";
import { redirects } from "../../src/lib/routing/paths.ts";

export async function checkRendering(t, read) {
  const page = read("blog/中文测试/index.html");
  await t.test("resource pages and the full corpus list the configured links in order", () => {
    const corpus = read("llms-full.txt");
    for (const [file, list] of [
      ["books.md", "- [Example](https://example.org/book)"],
      [
        "courses.md",
        "- [Basics](https://example.org/start) · 3 lessons · Start here.\n" +
          "- [Practice](https://example.org/practice) · 0 · See <https://example.org/~team/java_examples>",
      ],
    ]) {
      const text = read(file);
      assert.ok(text.endsWith("\n\n" + list + "\n"), file);
      assert.ok(corpus.includes(text), file);
    }
  });
  await t.test("zero lessons render as course metadata", () => {
    assert.match(
      read("courses/index.html"),
      /<p class="course-card__meta">0<\/p>\s*<h2>Practice<\/h2>/,
    );
  });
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
    for (const term of ["tags/java", "categories/backend"])
      assert.match(read(term + "/index.html"), /class="eyebrow">Tagged</);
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
}
