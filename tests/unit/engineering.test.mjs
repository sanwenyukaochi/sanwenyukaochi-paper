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
    "../../styles/monokai.mjs",
    "../../content.config.ts",
    "../../content.config",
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
  const forbidden = [
    'export const load = () => import("node:fs");',
    'export type Entry = import("../../adapters/content.ts").Entry;',
    "export const env = process.env;",
    "export const url = globalThis.process.env.SITE_URL;",
    "export const mode = import.meta.env;",
  ];
  const source = forbidden.join("\n");
  const eslint = new ESLint();
  for (const filePath of ["src/lib/new/rule.ts", "src/config/site.ts"]) {
    const [result] = await eslint.lintText(source, { filePath });
    assert.deepEqual(
      result.messages.map((message) => message.line),
      forbidden.map((_, index) => index + 1),
    );
  }
});

test("publication workflow consumes the due flag and only exposes the hook to its final step", () => {
  const workflow = parse(readFileSync(".github/workflows/daily-deploy.yml", "utf8"));
  assert.equal(workflow.on.schedule[0].cron, "0 0 * * *");
  assert.ok(Object.hasOwn(workflow.on, "workflow_dispatch"));
  const { steps } = workflow.jobs.publish;
  const check = steps.find((step) => step.run === "node scripts/deployment/check-due.ts");
  assert.equal(check.if, "github.event_name == 'schedule'");
  const triggers = steps.filter((step) => step.env?.NETLIFY_BUILD_HOOK);
  assert.equal(triggers.length, 1);
  const [trigger] = triggers;
  assert.equal(trigger, steps.at(-1));
  assert.equal(trigger.env.NETLIFY_BUILD_HOOK, "${{ secrets.NETLIFY_BUILD_HOOK }}");
  assert.equal(
    trigger.if.trim().replace(/\s+/g, " "),
    `github.event_name == 'workflow_dispatch' || steps.${check.id}.outputs.due == 'true'`,
  );
  assert.match(trigger.run, /^curl\s+.*-X POST\s+.*"\$NETLIFY_BUILD_HOOK"$/);
});
