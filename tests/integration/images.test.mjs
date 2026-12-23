import { test } from "node:test";
import assert from "node:assert/strict";
import { createProject } from "../helpers/project.mjs";
import { serializeMarkdown } from "../../scripts/authoring/articles.ts";
import { existsSync } from "node:fs";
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
  for (const script of ["scripts/images/optimize.ts", "scripts/build/build.ts"]) {
    assert.throws(() => run(script), /Ambiguous image owner.*demo\.svg/);
    for (const size of ["images", "preview-images"]) {
      assert.ok(!existsSync(path("public/" + size + "/blog/release/demo.svg")));
    }
  }
});

test("malformed private cover paths identify the article before writing any image", (t) => {
  const { path, write, run } = createProject({ t });
  const post = { title: "Example", description: "Sample", date: "2024-01-01" };
  write("src/content/blog/release/demo.md", serializeMarkdown(post));
  write("raw-images/blog/release/demo.svg", "<svg/>");
  write(
    "src/content/blog/release/later.md",
    serializeMarkdown({ ...post, date: "2999-01-01", image: "/images/blog/release/100%.svg" }),
  );
  for (const script of ["scripts/images/optimize.ts", "scripts/build/build.ts"]) {
    assert.throws(() => run(script), /Invalid cover URL.*release\/later\.md.*percent/i);
    assert.ok(!existsSync(path("public/images/blog/release/demo.svg")));
  }
});

test("the same scheduled cover cannot be published through URL variants", (t) => {
  const { path, write, run } = createProject({ t });
  const data = { title: "Cover", description: "Reference", date: "2024-01-01" };
  write("src/content/blog/release/demo.md", serializeMarkdown({ ...data, slug: "published" }));
  write("raw-images/blog/release/demo.svg", "<svg/>");
  for (const image of [
    "/images/blog/release/demo.svg?v=2",
    "/images/blog/release/%64emo.svg#icon",
    "/%69mages/blog%2Frelease/demo.svg",
    "https://site.test/images/blog/release/demo.svg",
  ]) {
    write(
      "src/content/blog/release/later.md",
      serializeMarkdown({ ...data, date: "2999-01-01", image }),
    );
    assert.throws(() => run("scripts/images/optimize.ts"), /Ambiguous image owner/, image);
    for (const size of ["images", "preview-images"])
      assert.ok(!existsSync(path("public/" + size + "/blog/release/demo.svg")));
  }
  assert.throws(() => run("scripts/build/build.ts"), /Ambiguous image owner/);
});
