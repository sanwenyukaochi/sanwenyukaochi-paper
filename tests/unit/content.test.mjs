import test from "node:test";
import assert from "node:assert/strict";
import { language, summary } from "../../src/lib/content/metadata.ts";
import { relatedPosts } from "../../src/lib/content/related.ts";
import { indexText, indexedMarkdownPaths } from "../../src/lib/output/llms.ts";
import { markdown, markdownBody } from "../../src/lib/output/markdown.ts";

test("only the active resource list follows the original Markdown body", () => {
  const entry = {
    collection: "pages",
    body: "Read **first**.\n",
    data: {
      template: "books",
      books: [{ title: "Book [2]", url: "https://example.org/a)b", description: "One\ntwo" }],
      courses: [],
    },
  };
  assert.equal(
    markdownBody(entry),
    "Read **first**.\n\n- [Book \\[2\\]](https://example.org/a\\)b) · One two",
  );
  for (const template of ["courses", "page"]) {
    entry.data.template = template;
    assert.equal(markdownBody(entry), entry.body);
  }
});

test("manual metadata wins over inferred language and excerpts", () => {
  const entry = {
    data: { title: "Test" },
    body: "中文",
    rendered: { html: "<p>Hello <strong>world</strong>.</p><script>ignore()</script>" },
  };
  assert.equal(language(entry), "zh-CN");
  assert.equal(summary(entry), "Hello world.");
  entry.data.lang = "en";
  entry.data.description = "Manual";
  assert.equal(language(entry), "en");
  assert.equal(summary(entry), "Manual");
});

test("related posts prefer matching categories, skip self and keep ties stable", () => {
  const post = (id, year, category) => ({
    id,
    data: { date: new Date(year + "-01-01"), categories: [category] },
  });
  const current = post("current", 2026, "Java");
  const posts = [
    current,
    post("year", 2026, "SQL"),
    post("first", 2025, "JAVA"),
    post("second", 2025, "Java"),
    post("both", 2026, "Java"),
    post("other", 2024, "SQL"),
  ];
  assert.deepEqual(
    relatedPosts(current, posts).map((p) => p.id),
    ["both", "first", "second"],
  );
  assert.deepEqual(relatedPosts(current, [current, posts.at(-1)]), []);
});

test("text outputs keep the local index address independent of the canonical URL", () => {
  const site = new URL("https://site.test/");
  const entry = {
    collection: "blog",
    id: "release/source",
    body: "Content",
    data: {
      title: "Title",
      slug: "中文",
      canonical: "https://elsewhere.test/post/",
      author: "Example",
      tags: [],
      date: new Date("2025-12-31T23:00:00-02:00"),
    },
  };
  const index = indexText([entry], site);
  assert.match(index, /### 2026/);
  assert.deepEqual([...indexedMarkdownPaths(index, site.origin)], ["/blog/中文.md"]);
  const text = markdown(entry, site);
  assert.ok(text.includes("Published: 2026-01-01"));
  assert.ok(text.includes("Canonical: https://elsewhere.test/post/"));
});
