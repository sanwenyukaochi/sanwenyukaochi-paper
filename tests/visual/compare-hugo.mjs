// Both renderers receive the same fixed content. The reference theme is never edited.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { XMLParser } from "fast-xml-parser";
import { dirname, join, resolve } from "node:path";
import { previewPath } from "../../src/lib/routing/paths.ts";
import { readMarkdown, serializeMarkdown } from "../../scripts/authoring/articles.ts";
import { pages as pageData } from "../fixtures/pages.mjs";
import { SITE, NAV_ITEMS, AI_FILES } from "../fixtures/site.ts";
import { compare } from "./visual.mjs";

const revision = "bc18e0382c44fb286b26891a11746c353ed43f32";
const reference = resolve(".reference", revision);
const image = "/images/Siva.webp";
const cover = "/images/power-of-value-objects.webp";
const preview = previewPath(cover);
const pages = Object.keys(pageData);
const pageSlug = (name) => pageData[name].slug ?? name;

mkdirSync(".reference", { recursive: true });
const workspace = mkdtempSync(resolve(".reference/parity-"));
const hugo = join(workspace, "hugo");
const astro = join(workspace, "astro");

function prepareReference() {
  if (existsSync(reference + "/themes/sivalabs")) return;
  const archive = join(workspace, "reference.tar.gz");
  execFileSync("curl", [
    "-fLsS",
    "https://codeload.github.com/sivalabs/sivalabs-hugo/tar.gz/" + revision,
    "-o",
    archive,
  ]);
  mkdirSync(reference, { recursive: true });
  execFileSync("tar", ["-xzf", archive, "-C", reference, "--strip-components=1"]);
}

function write(file, content) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function copyImage(path) {
  const source = reference + "/static" + path;
  cpSync(source, hugo + "/static" + path);
  cpSync(source, astro + "/public" + path);
}

function prepareSites() {
  cpSync(reference + "/themes", hugo + "/themes", { recursive: true });
  cpSync("src", astro + "/src", {
    recursive: true,
    filter: (path) =>
      resolve(path) !== resolve("src/content") && resolve(path) !== resolve("src/config/site.ts"),
  });
  for (const file of ["astro.config.mjs", "scripts", "tsconfig.json", "package.json"]) {
    cpSync(file, join(astro, file), { recursive: true });
  }
  for (const path of [image, cover, preview]) copyImage(path);
  const config = readFileSync(reference + "/hugo.toml", "utf8").replace(
    /\[services.googleAnalytics\][\s\S]+?(?=\[taxonomies\])/,
    "",
  );
  write(hugo + "/hugo.toml", config);
  const author = config.split("[params.author]")[1];
  const accounts = Object.fromEntries(
    Array.from(author.matchAll(/name = "([^"]+)"\s+url = "([^"]+)"/g), (m) => [m[1], m[2]]),
  );
  const site = {
    ...SITE,
    title: "SivaLabs",
    authorImage: image,
    authorBio: author.match(/bio = '([^']+)'/)[1],
    supportUrl: "https://example.org/",
  };
  const social = Object.entries(accounts)
    .filter(([, href]) => href)
    .map(([label, href]) => ({ label, href }));
  write(
    astro + "/src/config/site.ts",
    [
      "export const SITE = " + JSON.stringify(site),
      "export const NAV_ITEMS = " + JSON.stringify(NAV_ITEMS),
      "export const AI_FILES = " + JSON.stringify(AI_FILES),
      "export const SOCIAL_LINKS = " + JSON.stringify(social),
    ].join(";\n"),
  );
}

function pageFixture(name) {
  if (name === "contact" || name === "privacy") {
    const body =
      name === "contact"
        ? "## Contact the author\n\nSee the [About page](/about/) for public profiles."
        : "## Search\n\nUse the [blog](/blog/) to browse articles.\n\n## Media\n\nExternal media may use cookies.";
    return { data: { ...pageData[name], type: "page", layout: "single" }, body };
  }
  if (["books", "projects", "support", "conferences"].includes(name)) {
    const { data, body } = readMarkdown(reference + "/content/pages/" + name + ".md");
    data.date = data.date.slice(0, 10);
    for (const book of data.books ?? []) copyImage(book.image);
    return { data, body };
  }
  const data = {
    title: pageData[name].title,
    date: "2018-01-01",
    slug: pageSlug(name),
    type: "page",
    layout: name === "about" || name === "courses" ? name : "single",
  };
  if (name === "about") data.profile = { image };
  if (name === "courses")
    data.courses = [
      {
        title: "Practical Java",
        image: cover,
        url: "https://example.org/",
        description: "A guide to Java.",
        lessons: "12 lessons",
      },
    ];
  return { data, body: "## Introduction\n\nLearn more about **Java** and Spring Boot.\n" };
}

function writeTraining() {
  const path = "/content/trainings/sample.md";
  const fields = {
    title: "Java Training",
    date: "2023-01-01",
    toc: true,
    description: "Practice with Java records.",
  };
  const intro = [
    "## Schedule",
    "| Topic | Time |\n| --- | --- |\n| Records | 09:00 |\n| Testing | 10:00 |",
    "## Examples",
    "```java\npublic record Book(String title) {}\n```",
    "> [!WARNING] Read this first\n> Back up **your work**.",
  ];
  const boxes = ["info", "tip", "warning", "important"];
  const message = "Run the **tests** before the next exercise.";
  const hugoBoxes = boxes.map((type) => `{{< box ${type} >}}\n${message}\n{{< /box >}}`);
  const astroBoxes = boxes.map((type) => `> [!BOX-${type.toUpperCase()}]\n> ${message}`);
  write(hugo + path, serializeMarkdown(fields, [...intro, ...hugoBoxes].join("\n\n")));
  write(astro + "/src" + path, serializeMarkdown(fields, [...intro, ...astroBoxes].join("\n\n")));
}

function writeFixtures() {
  writeTraining();
  for (const name of pages) {
    const { data, body } = pageFixture(name);
    const { layout, ...fields } = data;
    const path = "/content/pages/" + name + ".md";
    write(hugo + path, serializeMarkdown(data, body));
    write(
      astro + "/src" + path,
      serializeMarkdown({ ...fields, template: layout === "single" ? "page" : layout }, body),
    );
  }

  const body =
    "## Introduction\n\nA **value object** represents a value.\n\n## Example\n\nUse a named type for an identifier.\n\n> [!TIP]\n> Keep values immutable.\n";
  for (let i = 1; i <= 14; i++) {
    const withoutImage = i === 14;
    const info = {
      title: withoutImage ? "The Power of Value Objects" : "Java and Spring Boot " + i,
      slug: "sample-" + i,
      date: "2025-05-" + String(i).padStart(2, "0"),
      description: "A practical introduction to building maintainable applications.",
      toc: true,
      categories: ["Engineering"],
      tags: ["Java", "Spring Boot"],
    };
    const file = "/" + info.slug + ".md";
    write(
      astro + "/src/content/blog/release" + file,
      // Hugo uses one image for both card and hero. Use that same file for the hero comparison.
      serializeMarkdown({ ...info, image: withoutImage ? undefined : preview }, body),
    );
    write(
      hugo + "/content/blog" + file,
      serializeMarkdown({ ...info, type: "post", images: withoutImage ? [] : [preview] }, body),
    );
  }
}

function compareFeeds() {
  const parser = new XMLParser({ isArray: (name) => name === "item", ignoreAttributes: false });
  function channel(path) {
    const { channel } = parser.parse(readFileSync(path, "utf8")).rss;
    return {
      title: channel.title,
      link: channel.link,
      self: channel["atom:link"]["@_href"],
      items: channel.item.map(({ title, link }) => ({ title, link })),
    };
  }
  for (const section of [
    "",
    "blog/",
    "pages/",
    "trainings/",
    "categories/engineering/",
    "tags/java/",
    "tags/spring-boot/",
  ]) {
    const file = "/" + section + "rss.xml";
    assert.deepEqual(channel(astro + "/dist" + file), channel(hugo + "/public" + file), file);
  }
}

const cases = [
  ["home", "/"],
  ["blog", "/blog/"],
  ["second", "/blog/page/2/"],
  ["term", "/tags/java/"],
  ["term-second", "/tags/java/page/2/"],
  ["category", "/categories/engineering/"],
  ["post", "/blog/sample-14/"],
  ["post-cover", "/blog/sample-13/"],
  ["pages", "/pages/"],
  ["trainings", "/trainings/"],
  ["training", "/trainings/sample/"],
  ["categories", "/categories/"],
  ["tags", "/tags/"],
  ["search", "/", "search"],
  ["agents", "/", "agents"],
  ["mobile", "/", "menu"],
  ...pages.map((name) => [name, "/" + pageSlug(name) + "/"]),
];

try {
  prepareReference();
  prepareSites();
  writeFixtures();
  const options = {
    stdio: "inherit",
    env: { ...process.env, CONTEXT: "test", SITE_URL: "https://www.sivalabs.in/" },
  };
  execFileSync("hugo", ["--noBuildLock"], { ...options, cwd: hugo });
  execFileSync(process.execPath, [resolve("node_modules/astro/bin/astro.mjs"), "build"], {
    ...options,
    cwd: astro,
  });
  compareFeeds();
  await compare({
    cases,
    reference: hugo + "/public",
    actual: astro + "/dist",
    out: resolve("test-results/parity"),
  });
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
