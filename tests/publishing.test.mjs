import test from "node:test";
import assert from "node:assert/strict";
import { utcDate, isPublished, formatDate } from "../src/lib/publication.ts";
import { entryPath, termSlug, assertUnique, pagePath, previewPath } from "../src/lib/paths.ts";
import { indexedMarkdownPaths } from "../scripts/articles.mjs";
import { hasDuePost } from "../scripts/check-due.mjs";
import { callouts } from "../scripts/callouts.mjs";
import { markdownToHtml } from "satteri";
const now = utcDate("2026-12-16");
test("UTC dates, explicit offsets, invalid calendar dates", () => {
  assert.equal(now.toISOString(), "2026-12-16T00:00:00.000Z");
  assert.equal(+utcDate("2026-12-16T00:00:00"), +now);
  assert.equal(+utcDate("2026-12-16T08:00:00+08:00"), +now);
  assert.equal(formatDate(now), "December 16, 2026");
  assert.throws(() => utcDate("2026-02-29"));
});
test("directory, flags and schedule are independent", () => {
  for (const folder of ["draft", "release", "generated"]) {
    for (const draft of [undefined, false, true]) {
      const entry = { collection: "blog", id: folder + "/test", data: { date: now, draft } };
      assert.equal(isPublished(entry, now), folder === "release" && !draft);
      assert.equal(isPublished(entry, new Date(+now - 1)), false);
    }
  }
  assert.equal(
    isPublished({ collection: "pages", id: "about", data: { draft: true } }, now),
    false,
  );
});
test("stable slugs, pagination and conflict checks", () => {
  const post = { collection: "blog", id: "release/2026-12-16-测试", data: {} };
  assert.equal(entryPath(post), "/blog/测试/");
  assert.equal(entryPath({ ...post, data: { slug: "stable" } }), "/blog/stable/");
  assert.throws(() => entryPath({ ...post, data: { slug: "../x" } }));
  assert.throws(() => assertUnique(["/Blog/x/", "/blog/x/"]));
  assert.equal(pagePath("/tags/java/", 2), "/tags/java/page/2/");
  assert.equal(termSlug("Spring Boot"), "spring-boot");
  assert.equal(previewPath("/images/post.webp"), "/preview-images/post.webp");
});
test("article index uses exact decoded Markdown paths and rejects unrelated responses", () => {
  const index = [
    "## All articles",
    "### 2026",
    "- [甲](https://site.test/blog/%E7%94%B2.md)",
    "- [Other](https://site.test/other/blog/b.md)",
    "- [HTML](https://site.test/blog/b/)",
  ].join("\r\n");
  assert.deepEqual(indexedMarkdownPaths(index), new Set(["/blog/甲.md", "/other/blog/b.md"]));
  assert.throws(() => indexedMarkdownPaths("<html>Not found</html>"), /Unexpected llms.txt/);
});
test("trigger builds only for published posts absent from the deployed index", () => {
  const posts = [
    { url: "/blog/甲/", published: true },
    { url: "/blog/b/", published: false },
  ];
  assert.equal(hasDuePost(posts, new Set()), true);
  assert.equal(hasDuePost(posts, new Set(["/blog/甲.md"])), false);
});
test("Markdown alerts preserve inline formatting and ordinary quotes", () => {
  const { html } = markdownToHtml("> [!TIP]\n> **Try** it\n\n> Normal", {
    hastPlugins: [callouts],
  });
  assert.match(html, /alert-tip/);
  assert.match(html, /<strong>Try<\/strong>/);
  assert.match(html, /<blockquote>\s*<p>Normal/);
});

test("native media Markdown remains usable without Hugo", () => {
  const source =
    '<audio controls src="/audio/example.mp3"></audio>\n\n<iframe title="Tutorials" src="https://www.youtube-nocookie.com/embed/videoseries?list=PLdemo" allowfullscreen></iframe>';
  const { html } = markdownToHtml(source, { hastPlugins: [callouts] });
  assert.match(html, /<audio controls/);
  assert.match(html, /<iframe title="Tutorials"/);
});
