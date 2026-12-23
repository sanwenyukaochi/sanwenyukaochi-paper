import test from "node:test";
import assert from "node:assert/strict";
import { ESLint } from "eslint";
import { utcDate, isPublished, formatDate } from "../src/lib/publication.ts";
import { publicImageFilter } from "../src/lib/images.ts";
import {
  entryPath,
  termSlug,
  assertUnique,
  pagePath,
  firstPageAlias,
  isFirstPageAlias,
  previewPath,
  outputPath,
  slugify,
} from "../src/lib/paths.ts";
import { indexedMarkdownPaths } from "../scripts/articles.ts";
import { parse } from "yaml";
import { readFileSync } from "node:fs";
import { buildOrigin } from "../src/lib/environment.ts";

const now = utcDate("2026-12-16");

test("new domain modules cannot import Node, Astro or presentation code", async () => {
  const imports = [
    "fs",
    "node:fs",
    "astro:content",
    "astro/loaders",
    "../../components/blog/Listing.astro",
  ];
  const source = [...imports, "../paths.ts"].map((name) => 'import "' + name + '";').join("\n");
  const [result] = await new ESLint().lintText(source, { filePath: "src/lib/new/rule.ts" });
  assert.deepEqual(
    result.messages
      .filter((message) => message.ruleId === "no-restricted-imports")
      .map((message) => message.line),
    imports.map((_, index) => index + 1),
  );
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
  const before = publicImageFilter([post], new Date(+now - 1));
  const after = publicImageFilter([post], now);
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
  assert.throws(() => publicImageFilter([post, hidden], now)(files[0]), /Ambiguous image owner/);
});

test("stable slugs, pagination and conflict checks", () => {
  const post = { collection: "blog", id: "release/2026-12-16-测试", data: {} };
  assert.equal(entryPath(post), "/blog/测试/");
  assert.equal(entryPath({ ...post, data: { slug: "  stable " } }), "/blog/stable/");
  assert.throws(() => entryPath({ ...post, data: { slug: "../x" } }));
  assert.throws(() => assertUnique(["/Blog/x/", "/blog/x/"]));
  assert.equal(pagePath("/tags/java/", 2), "/tags/java/page/2/");
  assert.equal(firstPageAlias("/tags/java/"), "/tags/java/page/1/");
  assert.equal(isFirstPageAlias("/tags/java/page/1/"), true);
  assert.equal(isFirstPageAlias("/blog/series/page/1/"), false);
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

test("publication workflow consumes the due flag and only exposes the hook to its final step", () => {
  const workflow = parse(readFileSync(".github/workflows/daily-deploy.yml", "utf8"));
  assert.equal(workflow.on.schedule[0].cron, "0 0 * * *");
  const { steps } = workflow.jobs.publish;
  const check = steps.find((step) => step.run === "node scripts/check-due.ts");
  assert.equal(check.if, "github.event_name == 'schedule'");
  const triggers = steps.filter((step) => step.env?.NETLIFY_BUILD_HOOK);
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0], steps.at(-1));
  assert.ok(triggers[0].if.includes("steps." + check.id + ".outputs.due == 'true'"));
  assert.ok(triggers[0].if.includes("github.event_name == 'workflow_dispatch'"));
});
