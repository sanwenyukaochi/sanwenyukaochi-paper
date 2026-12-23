import { test } from "node:test";
import assert from "node:assert/strict";
import { SITE } from "../fixtures/site.ts";
import { copyApplication, createProject, workspace } from "../helpers/project.mjs";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { readMarkdown, serializeMarkdown } from "../../scripts/authoring/articles.ts";
test("Markdown round trips preserve horizontal rules in the body", (t) => {
  const file = resolve(workspace(t).dir, "post.md");
  const data = { title: "Example: 甲", date: "2026-01-01" };
  const body = "Before\n\n---\n\nAfter\n";
  writeFileSync(file, serializeMarkdown(data, body));
  assert.deepEqual(readMarkdown(file), { data, body });
});

test("clean checks Astro locks before removing unused directories", (t) => {
  const { path, write, run } = workspace(t);
  write("scripts/build/clean.mjs", readFileSync("scripts/build/clean.mjs"));
  const clean = () => run("scripts/build/clean.mjs");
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

test("application copies exclude personal inputs before adding fixtures", (t) => {
  const { path, dir } = workspace(t);
  copyApplication(dir);
  assert.ok(existsSync(path("src/config/environment.ts")));
  for (const privatePath of ["src/config/site.ts", "src/content", "public", "raw-images"])
    assert.ok(!existsSync(path(privatePath)), privatePath);
});

test("the fixture site pins its own navigation, avatar and content", (t) => {
  const { path } = createProject({ t });
  assert.equal(
    readFileSync(path("src/config/site.ts"), "utf8"),
    readFileSync("tests/fixtures/site.ts", "utf8"),
  );
  assert.ok(existsSync(path("public" + SITE.authorImage)));
  assert.deepEqual(readdirSync(path("src/content")).sort(), ["pages", "trainings"]);
});
