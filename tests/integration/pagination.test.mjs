import { test } from "node:test";
import assert from "node:assert/strict";
import { createProject } from "../helpers/project.mjs";
import { SITE } from "../fixtures/site.ts";
import { serializeMarkdown } from "../../scripts/authoring/articles.ts";
import { existsSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";
import { inspectHtml } from "../../scripts/validation/html.ts";
test("generated feeds keep the latest 50 posts and pagination keeps all 51 in order", (t) => {
  const { path, write, run, read } = createProject({ t });
  const posts = Array.from({ length: 51 }, (_, i) => {
    const date = new Date(Date.UTC(2024, 0, 1 + i)).toISOString();
    const slug = i === 0 ? "page/42" : "p" + i;
    const data = { title: "Post " + i, description: "Sample", date, tags: ["Java"], slug };
    write("src/content/blog/release/p" + i + ".md", serializeMarkdown(data));
    return "/blog/" + slug + "/";
  }).reverse();
  write(
    "src/content/pages/special.md",
    serializeMarkdown({ title: "Special", slug: "trainings/page/1" }),
  );
  run("scripts/build/build.ts");
  assert.ok(read("sitemap-0.xml").includes("/trainings/page/1/</loc>"));
  const parser = new XMLParser();
  for (const feed of ["rss.xml", "blog/rss.xml", "tags/java/rss.xml"]) {
    const { item } = parser.parse(read(feed)).rss.channel;
    assert.deepEqual(
      item.map(({ link }) => new URL(link).pathname),
      posts.slice(0, 50),
      feed,
    );
  }
  const total = Math.ceil(posts.length / SITE.postsPerPage);
  for (let page = 1; page <= total; page++) {
    const html = read(page === 1 ? "blog/index.html" : "blog/page/" + page + "/index.html");
    const links = [];
    inspectHtml(html, "https://site.test", (attrs) => {
      if (attrs.class === "post-card__image-link") links.push(attrs.href);
    });
    assert.deepEqual(links, posts.slice((page - 1) * SITE.postsPerPage, page * SITE.postsPerPage));
  }
  assert.ok(!existsSync(path("dist/blog/page/" + (total + 1) + "/index.html")));
  run("scripts/validation/check-dist.ts");
});
