import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pages } from "../fixtures/pages.mjs";
import { serializeMarkdown } from "../../scripts/authoring/articles.ts";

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

// Both fixture builds supply their own site identity, content and assets.
export function copyApplication(dir) {
  const excluded = new Set([resolve("src/content"), resolve("src/config/site.ts")]);
  for (const source of ["src", "scripts", "package.json", "tsconfig.json", "astro.config.mjs"]) {
    cpSync(source, resolve(dir, source), {
      recursive: true,
      filter: (name) => !excluded.has(resolve(name)),
    });
  }
}

export function createProject({ t, context } = {}) {
  const project = workspace(t, context);
  copyApplication(project.dir);
  cpSync("public", project.path("public"), {
    recursive: true,
    filter: (name) =>
      resolve(name) !== resolve("public/images") &&
      resolve(name) !== resolve("public/preview-images"),
  });
  cpSync("tests/helpers/commands", project.path("tests/helpers/commands"), { recursive: true });
  cpSync("tests/fixtures/site.ts", project.path("src/config/site.ts"));
  for (const [name, data] of Object.entries(pages))
    project.write("src/content/pages/" + name + ".md", serializeMarkdown(data));
  project.write(
    "src/content/trainings/example.md",
    serializeMarkdown({ title: "Example", date: "2024-01-01", draft: true }),
  );
  const read = (name) => readFileSync(project.path("dist/" + name), "utf8");
  return { ...project, read };
}
