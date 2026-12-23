import test from "node:test";
import assert from "node:assert/strict";
import { ESLint } from "eslint";
import { parse } from "yaml";
import { readFileSync } from "node:fs";

test("new domain modules cannot import Node, Astro or presentation code", async () => {
  const imports = [
    "fs",
    "node:fs",
    "astro:content",
    "astro/loaders",
    "../../adapters/content.ts",
    "../../adapters/rss.ts",
    "../../adapters/site-mode.ts",
    "../../../scripts/authoring/articles.ts",
    "../../components/blog/Listing.astro",
  ];
  const source = [...imports, "../routing/paths.ts"]
    .map((name) => 'import "' + name + '";')
    .join("\n");
  const [result] = await new ESLint().lintText(source, { filePath: "src/lib/new/rule.ts" });
  assert.deepEqual(
    result.messages
      .filter((message) => message.ruleId === "no-restricted-imports")
      .map((message) => message.line),
    imports.map((_, index) => index + 1),
  );
});

test("domain rules and configuration stay independent of dynamic imports and process state", async () => {
  const source =
    'export const load = () => import("node:fs");\nexport const env = process.env;\nexport const mode = import.meta.env;';
  const eslint = new ESLint();
  for (const filePath of ["src/lib/new/rule.ts", "src/config/site.ts"]) {
    const [result] = await eslint.lintText(source, { filePath });
    assert.deepEqual(
      result.messages.map((message) => message.line),
      [1, 2, 3],
    );
  }
});

test("publication workflow consumes the due flag and only exposes the hook to its final step", () => {
  const workflow = parse(readFileSync(".github/workflows/daily-deploy.yml", "utf8"));
  assert.equal(workflow.on.schedule[0].cron, "0 0 * * *");
  const { steps } = workflow.jobs.publish;
  const check = steps.find((step) => step.run === "node scripts/deployment/check-due.ts");
  assert.equal(check.if, "github.event_name == 'schedule'");
  const triggers = steps.filter((step) => step.env?.NETLIFY_BUILD_HOOK);
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0], steps.at(-1));
  assert.ok(triggers[0].if.includes("steps." + check.id + ".outputs.due == 'true'"));
  assert.ok(triggers[0].if.includes("github.event_name == 'workflow_dispatch'"));
});
