import { test } from "node:test";
import assert from "node:assert/strict";
import { createProject, workspace } from "./project.mjs";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { XMLParser } from "fast-xml-parser";
import sharp from "sharp";
import { readMarkdown, serializeMarkdown } from "../scripts/articles.ts";
import { SITE } from "../src/config.ts";
import { checkLive } from "../scripts/check-live.ts";
import { inspectHtml } from "../scripts/html.ts";
import { redirects, outputPath } from "../src/lib/paths.ts";

const privateMarker = "private-sentinel";

test("Markdown round trips preserve horizontal rules in the body", (t) => {
  const file = resolve(workspace(t).dir, "post.md");
  const data = { title: "Example: 甲", date: "2026-01-01" };
  const body = "Before\n\n---\n\nAfter\n";
  writeFileSync(file, serializeMarkdown(data, body));
  assert.deepEqual(readMarkdown(file), { data, body });
});

test("clean checks Astro locks before removing unused directories", (t) => {
  const { path, write, run } = workspace(t);
  write("scripts/clean.mjs", readFileSync("scripts/clean.mjs"));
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

test("a legacy filename cannot publish another post's scheduled cover", (t) => {
  const { path, write, run } = createProject({ t });
  const post = { title: "Example", description: "Cover ownership", date: "2024-01-01" };
  write("src/content/blog/release/demo.md", serializeMarkdown({ ...post, slug: "renamed" }));
  write(
    "src/content/blog/release/2999-01-01-demo.md",
    serializeMarkdown({
      ...post,
      date: "2999-01-01",
      slug: "demo",
      image: "/images/blog/release/demo.svg",
    }),
  );
  write("raw-images/blog/release/demo.svg", "<svg/>");
  for (const script of ["scripts/optimize-images.ts", "scripts/build.ts"]) {
    assert.throws(() => run(script), /Ambiguous image owner.*demo\.svg/);
    for (const size of ["images", "preview-images"]) {
      assert.ok(!existsSync(path("public/" + size + "/blog/release/demo.svg")));
    }
  }
});

function writePosts(write) {
  const post = (name, data, body) =>
    write("src/content/blog/" + name + ".md", serializeMarkdown(data, body));
  const draft = readMarkdown("tests/fixtures/example-draft.md");
  assert.equal(draft.data.draft, true);
  const hidden = {
    ...draft.data,
    canonical: "https://example.org/original/",
    title: privateMarker,
    tags: [privateMarker],
  };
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
}

test("isolated production build", async (t) => {
  const { path, write, run } = createProject({ t });
  const scenario = (name) => run("tests/scenarios.ts", name);
  const draftPath = run("scripts/new-post.ts", "私有草稿").trim();
  assert.match(draftPath, /^src\/content\/blog\/draft\/\d{4}-\d{2}-\d{2}-私有草稿\.md$/);
  writePosts(write);
  const image = await sharp({ create: { width: 100, height: 80, channels: 3, background: "red" } })
    .png()
    .toBuffer();
  write("raw-images/blog/draft/private.png", image);
  write("raw-images/published.png", image);
  const draftImages = ["images/blog/draft/private.webp", "preview-images/blog/draft/private.webp"];
  for (const file of draftImages) write(`public/${file}`, image);
  write("src/content/blog/draft/broken.md", "---\ntitle: [\n---");
  write("raw-images/blog/release/future/cover.png", image);
  write("raw-images/blog/release/future.png", image);
  write("raw-images/blog/release/orphan.png", image);
  write("raw-images/blog/release/中文测试/公开.png", image);
  write("raw-images/blog/release/中文测试.png", image);
  write("public/images/PUBLISHED.webp", image);
  write("public/images/blog/release/future/cover.webp", image);
  scenario("dev-images");
  run("scripts/optimize-images.ts");
  for (const file of draftImages) assert.ok(!existsSync(path(`public/${file}`)), file);
  for (const file of draftImages) assert.ok(existsSync(path(`.astro/${file}`)), file);
  const meta = await sharp(path("public/preview-images/published.webp")).metadata();
  assert.deepEqual([meta.width, meta.height], [600, 340]);
  // Simulate a build starting before the clock crosses the next scheduled entry.
  write(
    "src/content/pages/crossing.md",
    serializeMarkdown({ title: privateMarker, date: "2026-03-01T00:00:00.001Z" }),
  );
  scenario("build");
  assert.equal(existsSync(path("dist/crossing/index.html")), false);
  assert.ok(readdirSync(path("dist/images")).includes("published.webp"));
  assert.ok(existsSync(path("dist/images/blog/release/中文测试.webp")));
  for (const folder of ["images", "preview-images"]) {
    assert.ok(existsSync(path("dist/" + folder + "/blog/release/中文测试/公开.webp")));
    assert.ok(!existsSync(path("dist/" + folder + "/blog/release/orphan.webp")));
    assert.ok(existsSync(path(".astro/" + folder + "/blog/release/future/cover.webp")));
  }
  const read = (file) => readFileSync(path("dist/" + file), "utf8");

  await t.test("drafts, preview assets and scheduled posts stay private", () => {
    for (const file of readdirSync(path("dist"), { recursive: true })) {
      assert.doesNotMatch(file, /private|forgot|flagged|future|私有草稿/);
      if (!/\.(html|xml|md|txt)$/.test(file)) continue;
      const content = read(file);
      assert.ok(!content.includes(privateMarker) && !content.includes("私有草稿"), file);
    }
    run("scripts/check-dist.ts");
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

  await t.test("rechecking a snapshot ignores a later publication clock", () => {
    scenario("recheck");
  });
  await t.test("scheduled checks report missing posts, pages and trainings without network", () => {
    const index = read("llms.txt");
    for (const url of ["", "/blog/中文测试.md", "/about.md", "/trainings/java.md"]) {
      write(
        "index.txt",
        url
          ? index
              .split("\n")
              .filter((line) => !decodeURI(line).includes(url))
              .join("\n")
          : index,
      );
      write("output", "");
      scenario("due");
      assert.equal(readFileSync(path("output"), "utf8"), "due=" + Boolean(url) + "\n");
    }
    write("index.txt", "<html>oops</html>");
    write("output", "");
    assert.throws(() => scenario("due"), /Unexpected llms/);
    assert.equal(readFileSync(path("output"), "utf8"), "");
  });

  await t.test(
    "live checks parse metadata and require the exact redirect and 404 status",
    async () => {
      const request = async (url) => {
        const name = new URL(url).pathname;
        if (name === "/__health_missing_page__/") return new Response(null, { status: 404 });
        return new Response(read(name === "/sitemap.xml" ? "sitemap-index.xml" : outputPath(name)));
      };
      const site = "https://site.test";
      assert.ok((await checkLive(site, request)) > 0);
      const replace = (path, response) =>
        checkLive(site, async (url) => (url === site + path ? response : request(url)));
      const canonical = "<link href='https://site.test/' rel='canonical'>";
      await replace("/", new Response(canonical));
      await assert.rejects(
        replace("/", new Response(canonical + "<meta content='follow, NOINDEX' name='robots'>")),
        /indexing policy/,
      );
      await assert.rejects(
        replace(
          "/about-me/",
          new Response('<meta http-equiv="refresh" content="0;url=/about/wrong/">'),
        ),
        /Unexpected redirect/,
      );
      await replace("/about-me/", Response.redirect(site + "/about/", 301));
      await assert.rejects(
        replace("/about-me/", Response.redirect(site + "/about/wrong/", 302)),
        /Unexpected redirect/,
      );
      await assert.rejects(
        replace("/__health_missing_page__/", new Response("")),
        /instead of 404/,
      );
    },
  );

  await t.test("output verification catches stale, missing, reordered and misdirected data", () => {
    const check = () => run("scripts/check-dist.ts");
    for (const [file, mutate, pattern] of [
      ["blog/rss.xml", (s) => s.replace(/<item>[\s\S]*?<\/item>/, ""), /blog\/rss.xml mismatch/],
      [
        "rss.xml",
        (s) => s.replace(/(<item>[\s\S]*?<\/item>)(<item>[\s\S]*?<\/item>)/, "$2$1"),
        /rss.xml mismatch/,
      ],
      ["robots.txt", (s) => s.replace("Allow:", "Disallow:"), /robots.txt/],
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
    const manifest = JSON.parse(read("site.webmanifest"));
    manifest.icons.push({ src: "missing.png" });
    manifest.start_url = "/images";
    write("dist/site.webmanifest", JSON.stringify(manifest));
    assert.throws(
      () => run("scripts/check-dist.ts"),
      (error) => {
        assert.match(error.stderr, /site\.webmanifest → missing\.png/);
        assert.match(error.stderr, /site\.webmanifest → images/);
        return true;
      },
    );
  });
});

test("generated feeds keep the latest 50 posts and pagination keeps all 51 in order", (t) => {
  const { path, write, run } = createProject({ t });
  const posts = Array.from({ length: 51 }, (_, i) => {
    const date = new Date(Date.UTC(2024, 0, 1 + i)).toISOString();
    const data = { title: "Post " + i, description: "Sample", date, tags: ["Java"] };
    write("src/content/blog/release/p" + i + ".md", serializeMarkdown(data));
    return "/blog/p" + i + "/";
  }).reverse();
  run("scripts/build.ts");
  const read = (name) => readFileSync(path("dist/" + name), "utf8");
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
  run("scripts/check-dist.ts");
});
