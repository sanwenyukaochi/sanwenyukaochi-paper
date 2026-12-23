import { readFileSync } from "node:fs";
import { createProject } from "./project.mjs";

export const articlePath = "/blog/reading-example/";

// One isolated build per Playwright invocation. No user posts or draft assets are copied.
export default function setup() {
  const { write, run, path, cleanup } = createProject({ context: "deploy-preview" });
  try {
    write(
      "src/content/blog/release/reading-example.md",
      readFileSync("tests/fixtures/reading-example.md"),
    );
    run("scripts/build/build.ts");
    run("scripts/validation/check-dist.ts");
    process.env.UI_FIXTURE = path("dist");
    return cleanup;
  } catch (error) {
    cleanup();
    throw error;
  }
}
