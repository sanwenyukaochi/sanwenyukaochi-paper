// Both renderers receive the same fixed content. The reference theme is never edited.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { parse, stringify } from "yaml";
import { compare } from "./visual.mjs";
const revision = "bc18e0382c44fb286b26891a11746c353ed43f32";
const reference = resolve(".reference/" + revision);
if (!existsSync(reference + "/themes/sivalabs")) {
  mkdirSync(reference, { recursive: true });
  const archive = resolve(".reference/" + revision + ".tar.gz");
  execFileSync("curl", [
    "-fLsS",
    "https://codeload.github.com/sivalabs/sivalabs-hugo/tar.gz/" + revision,
    "-o",
    archive,
  ]);
  execFileSync("tar", ["-xzf", archive, "-C", reference, "--strip-components=1"]);
}
const workspace = mkdtempSync(resolve(".reference/parity-"));
const hugo = join(workspace, "hugo");
const astro = join(workspace, "astro");
const write = (file, content) => {
  mkdirSync(resolve(file, ".."), { recursive: true });
  writeFileSync(file, content);
};
const copy = (from, to) => cpSync(from, to, { recursive: true });
copy(reference + "/themes", hugo + "/themes");
cpSync("src", astro + "/src", {
  recursive: true,
  filter: (path) => !path.startsWith("src/content/"),
});
write(
  astro + "/src/content/trainings/sample.md",
  "---\ntitle: Training\ndraft: true\ndate: 2023-01-01\n---\n",
);
copy("astro.config.mjs", astro + "/astro.config.mjs");
copy("scripts/callouts.mjs", astro + "/scripts/callouts.mjs");
copy("tsconfig.json", astro + "/tsconfig.json");
copy("package.json", astro + "/package.json");
const image = "/images/Siva.webp";
const cover = "/images/power-of-value-objects.webp";
for (const path of [image, cover, cover.replace("/images/", "/preview-images/")]) {
  copy(reference + "/static" + path, hugo + "/static" + path);
  copy(reference + "/static" + path, astro + "/public" + path);
}
const config = readFileSync(reference + "/hugo.toml", "utf8").replace(
  /\[services.googleAnalytics\][\s\S]+?(?=\[taxonomies\])/,
  "",
);
write(hugo + "/hugo.toml", config);
const author = config.split("[params.author]")[1];
const accounts = Object.fromEntries(
  Array.from(author.matchAll(/name = "([^"]+)"\s+url = "([^"]+)"/g), (m) => [m[1], m[2]]),
);
const source = readFileSync("src/config.ts", "utf8");
write(
  astro + "/src/config.ts",
  source
    .replace(/title: "sanwenyukaochi"/, 'title: "SivaLabs"')
    .replace(/authorImage: "[^"]+"/, 'authorImage: "' + image + '"')
    .replace(
      /authorBio:\s*"[^"]+"/,
      "authorBio: " + JSON.stringify(author.match(/bio = '([^']+)'/)[1]),
    )
    .replace(/const accounts = \{[\s\S]+?\};/, "const accounts = " + JSON.stringify(accounts) + ";")
    .replace('supportUrl: ""', 'supportUrl: "https://example.org/"'),
);
const content = (data, body) => "---\n" + stringify(data) + "---\n\n" + body + "\n";
const pages = [
  "about",
  "books",
  "courses",
  "conferences",
  "projects",
  "tutorials",
  "support",
  "videos",
];
for (const name of pages) {
  // Include long-form lists and multi-card examples from the pinned repository.
  if (["books", "projects", "support", "conferences"].includes(name)) {
    const source = readFileSync(reference + "/content/pages/" + name + ".md", "utf8");
    const [, frontmatter, body] = source.split(/^(?:---)\r?$/m);
    const { layout, ...data } = parse(frontmatter);
    data.date = data.date.slice(0, 10);
    for (const book of data.books ?? []) {
      copy(reference + "/static" + book.image, hugo + "/static" + book.image);
      copy(reference + "/static" + book.image, astro + "/public" + book.image);
    }
    write(hugo + "/content/pages/" + name + ".md", content({ ...data, layout }, body));
    write(
      astro + "/src/content/pages/" + name + ".md",
      content({ ...data, template: layout }, body),
    );
    continue;
  }
  const title = name[0].toUpperCase() + name.slice(1);
  const template = ["about", "books", "courses", "support"].includes(name) ? name : "page";
  const common = { title, date: "2018-01-01", slug: name === "videos" ? "blog/videos" : name };
  const resources =
    template === "books" || template === "courses"
      ? {
          [template]: [
            {
              title: "Practical Java",
              image: cover,
              url: "https://example.org/",
              description: "A guide to Java.",
              ...(name === "courses" ? { lessons: "12 lessons" } : {}),
            },
          ],
        }
      : {};
  const body = "## Introduction\n\nLearn more about **Java** and Spring Boot.";
  write(
    astro + "/src/content/pages/" + name + ".md",
    content({ ...common, template, ...resources }, body),
  );
  write(
    hugo + "/content/pages/" + name + ".md",
    content(
      {
        ...common,
        type: "page",
        layout: template === "page" ? "single" : template,
        ...resources,
        profile: { image },
      },
      body,
    ),
  );
}
const cases = [];
for (let i = 1; i <= 14; i++) {
  const slug = "sample-" + i;
  const info = {
    title: i === 14 ? "The Power of Value Objects" : "Java and Spring Boot " + i,
    slug,
    date: "2025-05-" + String(i).padStart(2, "0"),
    description: "A practical introduction to building maintainable applications.",
    toc: true,
    categories: ["Engineering"],
    tags: ["Java", "Spring Boot"],
  };
  const body =
    "## Introduction\n\nA **value object** represents a value.\n\n## Example\n\nUse a named type for an identifier.\n\n> [!TIP]\n> Keep values immutable.";
  const file = "/" + slug + ".md";
  write(
    astro + "/src/content/blog/release" + file,
    content({ ...info, image: i === 14 ? undefined : cover }, body),
  );
  write(
    hugo + "/content/blog" + file,
    content(
      {
        ...info,
        type: "post",
        images: i === 14 ? [] : [cover.replace("/images/", "/preview-images/")],
      },
      body,
    ),
  );
}
const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, CONTEXT: "test", SITE_URL: "https://www.sivalabs.in/" },
  });
run("hugo", ["--noBuildLock"], hugo);
run(process.execPath, [resolve("node_modules/astro/bin/astro.mjs"), "build"], astro);
cases.push(
  ["home", "/"],
  ["blog", "/blog/"],
  ["second", "/blog/page/2/"],
  ["term", "/tags/java/"],
  ["post", "/blog/sample-14/"],
  ["categories", "/categories/"],
  ["tags", "/tags/"],
  ["search", "/", "search"],
  ["agents", "/", "agents"],
  ["mobile", "/", "menu"],
  ...pages.map((name) => [name, name === "videos" ? "/blog/videos/" : "/" + name + "/"]),
);
await compare({
  cases,
  reference: hugo + "/public",
  actual: astro + "/dist",
  out: resolve("test-results/parity"),
});
