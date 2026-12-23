import test from "node:test";
import assert from "node:assert/strict";
import { inspectHtml } from "../../scripts/validation/html.ts";
import { utcDate, isPublished, formatDate } from "../../src/lib/publication/publication.ts";
import { firstPageAlias, pagePath } from "../../src/lib/routing/pagination.ts";
import { publicImageFilter } from "../../src/lib/publication/images.ts";
import {
  entryPath,
  termSlug,
  assertUnique,
  previewPath,
  outputPath,
  slugify,
} from "../../src/lib/routing/paths.ts";
import { indexedMarkdownPaths } from "../../src/lib/output/llms.ts";
import { buildOrigin } from "../../src/config/environment.ts";

const now = utcDate("2026-12-16");

test("only standalone robots directives disable indexing", () => {
  for (const [value, expected] of [
    ["index, max-image-preview:none", false],
    ["max-image-preview: none", false],
    ["none", true],
    ["follow, NOINDEX", true],
  ]) {
    const html = '<meta name="robots" content="' + value + '">';
    assert.equal(inspectHtml(html, "https://site.test/").noindex, expected, value);
  }
});

test("UTC dates, explicit offsets, invalid calendar dates", () => {
  assert.equal(now.toISOString(), "2026-12-16T00:00:00.000Z");
  assert.equal(+utcDate("2026-12-16T00:00:00"), +now);
  assert.equal(+utcDate("2026-12-16T08:00:00+08:00"), +now);
  assert.equal(formatDate(now), "December 16, 2026");
  assert.throws(() => utcDate("2026-02-29"));
});

test("directory, flags and schedule are independent", () => {
  const beforePublication = new Date(now.getTime() - 1);
  for (const folder of ["draft", "release", "generated"]) {
    for (const draft of [undefined, false, true]) {
      const entry = { collection: "blog", id: folder + "/test", data: { date: now, draft } };
      const scenario = `${folder} with draft=${draft}`;
      assert.equal(isPublished(entry, now), folder === "release" && !draft, scenario);
      assert.equal(isPublished(entry, beforePublication), false, scenario);
    }
  }
  assert.equal(
    isPublished({ collection: "pages", id: "about", data: { draft: true } }, now),
    false,
  );
});

test("dedicated directories follow the full slug and legacy covers respect the publication clock", () => {
  const post = {
    collection: "blog",
    id: "release/2026-12-16-post",
    data: { slug: "series/part", date: now },
  };
  const files = ["blog/release/series/part/cover.webp", "blog/release/2026-12-16-post.webp"];
  const before = publicImageFilter([post], new Date(+now - 1), "https://site.test");
  const after = publicImageFilter([post], now, "https://site.test");
  for (const file of files) {
    assert.equal(before(file), false);
    assert.equal(after(file), true);
  }
  assert.equal(after("blog/release/series/other.webp"), false);
  assert.equal(after("blog/release/2026-12-16-post/cover.webp"), false);
  assert.equal(after("blog/draft/series/part/cover.webp"), false);
  assert.equal(before("common/logo.webp"), true);
  const hidden = {
    ...post,
    id: "release/other",
    data: { draft: true, image: "/images/" + files[0] },
  };
  assert.throws(
    () => publicImageFilter([post, hidden], now, "https://site.test")(files[0]),
    /Ambiguous image owner/,
  );
});

test("an unpublished filename does not need a public URL to reserve a cover", () => {
  const post = { id: "release/demo", collection: "blog", data: { slug: "live" } };
  const hidden = { id: "release/work in progress", collection: "blog", data: { draft: true } };
  const allow = (image) =>
    publicImageFilter(
      [post, { ...hidden, data: { ...hidden.data, image } }],
      now,
      "https://site.test",
    );
  for (const image of [
    "/images/blog/release/demo.svg?v=1#icon",
    "/preview-images/blog/release/%64emo.svg",
    "/images/blog/release/DEMO.svg",
  ])
    assert.throws(() => allow(image)("blog/release/demo.svg"), /Ambiguous image owner/);
  for (const image of [
    "/images/common/100%.webp",
    "/preview-images/common/nested/100%.webp",
    "https://cdn.test/images/blog/release/demo.svg",
  ])
    assert.ok(allow(image)("blog/release/demo.svg"));
  assert.throws(() => entryPath(hidden), /Invalid slug/);
});

test("stable slugs, pagination and conflict checks", () => {
  const post = { collection: "blog", id: "release/2026-12-16-测试", data: {} };
  assert.equal(entryPath(post), "/blog/测试/");
  assert.equal(entryPath({ ...post, data: { slug: "  stable " } }), "/blog/stable/");
  assert.throws(() => entryPath({ ...post, data: { slug: "../x" } }));
  assert.throws(() => assertUnique(["/Blog/x/", "/blog/x/"]));
  assert.equal(pagePath("/tags/java/", 2), "/tags/java/page/2/");
  assert.equal(firstPageAlias("/tags/java/"), "/tags/java/page/1/");
  assert.equal(slugify(" Spring Boot / 教程！"), "Spring-Boot-教程");
  assert.equal(termSlug("Spring Boot"), "spring-boot");
  assert.equal(outputPath("/"), "index.html");
  assert.equal(outputPath("/tags/%E7%94%B2/"), "tags/甲/index.html");
  assert.equal(outputPath("/blog/%E7%94%B2.md"), "blog/甲.md");
  assert.equal(previewPath("/images/post.webp"), "/preview-images/post.webp");
});

test("article index uses exact decoded Markdown paths and rejects unrelated responses", () => {
  const index = [
    "## All articles",
    "### 2026",
    "- [甲](https://site.test/blog/%E7%94%B2.md)",
    "- [Other](https://site.test/other/blog/b.md)",
  ].join("\r\n");
  assert.deepEqual(
    indexedMarkdownPaths(index, "https://site.test"),
    new Set(["/blog/甲.md", "/other/blog/b.md"]),
  );
  assert.throws(() => indexedMarkdownPaths("<html>Not found</html>"), /Unexpected llms.txt/);
});

test("invalid dates, origins and corrupt indexes fail closed", () => {
  for (const date of ["2026-01-01T24:00", "2026-13-01", new Date(NaN)])
    assert.throws(() => utcDate(date));
  for (const value of [
    "ftp://site.test",
    "https://site.test/path",
    "https://user@site.test/",
    "https://site.test/#",
  ])
    assert.throws(() => buildOrigin({ SITE_URL: value }));
  assert.throws(() => buildOrigin({ NETLIFY: "true" }));
  assert.equal(buildOrigin({ URL: "https://example.test/" }), "https://example.test");
  for (const line of [
    "",
    "- [Wrong](https://elsewhere.test/x.md)",
    "- [HTML](https://site.test/blog/b/)",
  ])
    assert.throws(() => indexedMarkdownPaths("## All articles\n" + line, "https://site.test"));
});
