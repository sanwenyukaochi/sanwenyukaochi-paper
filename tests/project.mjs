import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export function workspace(t) {
  mkdirSync(".reference", { recursive: true });
  const dir = mkdtempSync(resolve(".reference/build-test-"));
  const cleanup = () => rmSync(dir, { recursive: true, force: true });
  t?.after(cleanup);
  return { dir, cleanup };
}

export function createProject(
  t,
  sources = ["src", "scripts", "package.json", "tsconfig.json", "astro.config.mjs", "public"],
  context = "production",
) {
  const { dir, cleanup } = workspace(t);
  const path = (name) => resolve(dir, name);
  const write = (name, content) => {
    mkdirSync(dirname(path(name)), { recursive: true });
    writeFileSync(path(name), content);
  };
  for (const source of sources) {
    cpSync(source, path(source), {
      recursive: true,
      filter: (name) =>
        !name.includes("/draft") &&
        !name.startsWith("src/content/blog/") &&
        !name.startsWith("public/images") &&
        !name.startsWith("public/preview-images"),
    });
  }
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
  return { path, write, run, cleanup };
}
