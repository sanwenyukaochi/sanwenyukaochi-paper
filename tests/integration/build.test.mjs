import { test } from "node:test";
import assert from "node:assert/strict";
import { createProject } from "../helpers/project.mjs";
import { serializeMarkdown } from "../../scripts/authoring/articles.ts";
import { existsSync, readdirSync } from "node:fs";
import sharp from "sharp";
import { writePosts, privateMarker } from "../fixtures/posts.mjs";
import { checkRendering } from "./rendering.mjs";
import { checkDeployment } from "./deployment.mjs";
import { checkValidation } from "./validation.mjs";

test("isolated production build", async (t) => {
  const project = createProject({ t });
  const { path, write, run, read } = project;
  const cutoff = "2026-03-01T00:00:00Z";
  const draftPath = run("scripts/authoring/new-post.ts", "私有草稿").trim();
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
  run("tests/helpers/commands/preview.ts");
  run("scripts/images/optimize.ts");
  for (const file of draftImages) assert.ok(!existsSync(path(`public/${file}`)), file);
  for (const file of draftImages) assert.ok(existsSync(path(`.astro/${file}`)), file);
  const meta = await sharp(path("public/preview-images/published.webp")).metadata();
  assert.deepEqual([meta.width, meta.height], [600, 340]);
  // Simulate a build starting before the clock crosses the next scheduled entry.
  write(
    "src/content/pages/crossing.md",
    serializeMarkdown({ title: privateMarker, date: "2026-03-01T00:00:00.001Z" }),
  );
  run("tests/helpers/commands/build.ts", cutoff);
  assert.equal(existsSync(path("dist/crossing/index.html")), false);
  assert.ok(readdirSync(path("dist/images")).includes("published.webp"));
  assert.ok(existsSync(path("dist/images/blog/release/中文测试.webp")));
  for (const folder of ["images", "preview-images"]) {
    assert.ok(existsSync(path("dist/" + folder + "/blog/release/中文测试/公开.webp")));
    assert.ok(!existsSync(path("dist/" + folder + "/blog/release/orphan.webp")));
    assert.ok(existsSync(path(".astro/" + folder + "/blog/release/future/cover.webp")));
  }

  await t.test("drafts, preview assets and scheduled posts stay private", () => {
    for (const file of readdirSync(path("dist"), { recursive: true })) {
      assert.doesNotMatch(file, /private|forgot|flagged|future|私有草稿/);
      if (!/\.(html|xml|md|txt)$/.test(file)) continue;
      const content = read(file);
      assert.ok(!content.includes(privateMarker) && !content.includes("私有草稿"), file);
    }
    run("scripts/validation/check-dist.ts");
  });

  await checkRendering(t, read);
  await checkDeployment(t, project, cutoff);
  await checkValidation(t, project);
});
