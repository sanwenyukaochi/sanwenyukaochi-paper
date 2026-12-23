import { readFileSync } from "node:fs";
import { mock } from "node:test";
import { checkDue } from "../scripts/check-due.ts";
import { previewImages } from "../scripts/optimize-images.ts";

// Each invocation runs in the fixture project with its own clock and working directory.
const cutoff = new Date("2026-03-01T00:00:00Z");
switch (process.argv[2]) {
  case "dev-images":
    await previewImages();
    break;
  case "build": {
    const { buildSite } = await import("../scripts/build.ts");
    await buildSite(cutoff);
    break;
  }
  case "recheck":
    mock.timers.enable({ apis: ["Date"], now: Date.parse("3000-01-01") });
    await import("../scripts/check-dist.ts");
    break;
  case "due":
    await checkDue(
      { SITE_URL: process.env.SITE_URL, GITHUB_OUTPUT: "output" },
      async () => new Response(readFileSync("index.txt", "utf8")),
      cutoff,
    );
    break;
  default:
    throw Error("Unknown fixture scenario: " + process.argv[2]);
}
