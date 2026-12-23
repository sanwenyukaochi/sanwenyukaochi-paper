import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { serializeMarkdown } from "../scripts/articles.ts";

export function workspace(t, context = "production") {
  mkdirSync(".reference", { recursive: true });
  const dir = mkdtempSync(resolve(".reference/build-test-"));
  const cleanup = () => rmSync(dir, { recursive: true, force: true });
  t?.after(cleanup);
  const path = (name) => resolve(dir, name);
  const write = (name, content) => {
    mkdirSync(dirname(path(name)), { recursive: true });
    writeFileSync(path(name), content);
  };
  const run = (file, ...args) =>
    execFileSync(process.execPath, [file, ...args], {
      cwd: dir,
      stdio: "pipe",
      env: {
        ...process.env,
        CONTEXT: context,
        SITE_URL: "https://site.test",
        PUBLIC_GA_MEASUREMENT_ID: "G-DEMO",
        PUBLIC_DISQUS_SHORTNAME: "example-test",
      },
      encoding: "utf8",
    });
  return { dir, path, write, run, cleanup };
}

// Stable targets for the navigation and legacy redirects, independent of personal content.
const pages = {
  about: { title: "About", template: "about" },
  books: { title: "Books", template: "books" },
  conferences: { title: "Conferences" },
  contact: { title: "Contact", slug: "blog/contact-me" },
  courses: { title: "Courses", template: "courses" },
  privacy: { title: "Privacy", slug: "blog/privacy_policy" },
  projects: { title: "Projects" },
  support: { title: "Support", template: "support" },
  tutorials: { title: "Tutorials" },
  videos: { title: "Videos", slug: "blog/videos" },
};

export function createProject({ t, context } = {}) {
  const project = workspace(t, context);
  const excluded = new Set(
    ["src/content", "public/images", "public/preview-images"].map((name) => resolve(name)),
  );
  for (const source of [
    "src",
    "scripts",
    "package.json",
    "tsconfig.json",
    "astro.config.mjs",
    "public",
    "tests/scenarios.ts",
  ]) {
    cpSync(source, project.path(source), {
      recursive: true,
      filter: (name) => !excluded.has(resolve(name)),
    });
  }
  for (const [name, data] of Object.entries(pages))
    project.write("src/content/pages/" + name + ".md", serializeMarkdown(data));
  project.write(
    "src/content/trainings/example.md",
    serializeMarkdown({ title: "Example", date: "2024-01-01", draft: true }),
  );
  return project;
}
