import assert from "node:assert/strict";
import { rmSync } from "node:fs";
export async function checkValidation(t, { path, read, write, run }) {
  await t.test("rechecking a snapshot ignores a later publication clock", () => {
    run("tests/helpers/commands/recheck.ts");
  });
  await t.test("output verification catches stale, missing, reordered and misdirected data", () => {
    const check = () => run("scripts/validation/check-dist.ts");
    for (const [file, mutate, pattern] of [
      ["blog/rss.xml", (s) => s.replace(/<item>[\s\S]*?<\/item>/, ""), /blog\/rss.xml mismatch/],
      [
        "rss.xml",
        (s) => s.replace(/(<item>[\s\S]*?<\/item>)(<item>[\s\S]*?<\/item>)/, "$2$1"),
        /rss.xml mismatch/,
      ],
      ["robots.txt", (s) => s.replace("Allow:", "Disallow:"), /robots.txt/],
      [
        "courses/index.html",
        (s) => s.replace(/<a\b([^>]*\bdata-resource-link\b[^>]*)>(.*?)<\/a>/s, "<div$1>$2</div>"),
        /resource links/,
      ],
      [
        "books/index.html",
        (s) => s.replace('href="https://example.org/book"', ""),
        /resource links/,
      ],
      [
        "courses/index.html",
        (s) => s.replace("example.org/start", "example.org/wrong"),
        /resource links/,
      ],
      ["books.md", (s) => s.replace("example.org/book", "example.org/wrong"), /Markdown body/],
      ["blog/中文测试.md", (s) => s.replace("Try", "Truncated"), /Markdown body/],
      ["llms-full.txt", (s) => s + "leak", /llms-full/],
      [
        "index.html",
        (s) => s.replace('data-host="site.test"', 'data-host="wrong.test"'),
        /Invalid search host/,
      ],
      [
        "about-me/index.html",
        (s) => s.replace("url=/about/", "url=/about-me/"),
        /Unexpected redirect/,
      ],
      ["sitemap-0.xml", (s) => s.replace(/<url>[\s\S]*?<\/url>/, ""), /Sitemap mismatch/],
    ]) {
      const original = read(file);
      write("dist/" + file, mutate(original));
      try {
        assert.throws(check, pattern, file);
      } finally {
        write("dist/" + file, original);
      }
    }
    for (const file of [
      "blog/removed/index.html",
      "blog/removed.md",
      "images/blog/release/future/cover.webp",
    ]) {
      write("dist/" + file, "stale");
      try {
        assert.throws(check, /mismatch/);
      } finally {
        rmSync(path("dist/" + file));
      }
    }
  });
  await t.test("the build check rejects missing manifest icons and directory links", () => {
    const original = read("site.webmanifest");
    const manifest = JSON.parse(original);
    manifest.icons.push({ src: "missing.png" });
    manifest.start_url = "/images";
    try {
      write("dist/site.webmanifest", JSON.stringify(manifest));
      assert.throws(
        () => run("scripts/validation/check-dist.ts"),
        (error) => {
          assert.match(error.stderr, /site\.webmanifest → missing\.png/);
          assert.match(error.stderr, /site\.webmanifest → images/);
          return true;
        },
      );
    } finally {
      write("dist/site.webmanifest", original);
    }
  });
}
