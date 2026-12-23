import { appendFileSync } from "node:fs";
import { readEntries } from "../authoring/articles.ts";
import { indexedMarkdownPaths } from "../../src/lib/output/llms.ts";
import { isPublished } from "../../src/lib/publication/publication.ts";
import { entryPath, markdownPath } from "../../src/lib/routing/paths.ts";
import { siteOrigin } from "../../src/config/environment.ts";

export async function checkDue(env: NodeJS.ProcessEnv, request = fetch, now = new Date()) {
  if (!env.SITE_URL) throw Error("Configure SITE_URL for scheduled publishing.");
  const origin = siteOrigin(env.SITE_URL);
  const response = await request(origin + "/llms.txt", {
    signal: AbortSignal.timeout(20000),
    redirect: "error",
  });
  if (!response.ok) throw Error("Cannot verify deployed articles: " + response.status);
  const deployed = indexedMarkdownPaths(await response.text(), origin);
  const due = readEntries().some(
    (entry) => isPublished(entry, now) && !deployed.has(markdownPath(entryPath(entry))),
  );
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, "due=" + due + "\n");
  return due;
}
if (import.meta.main) console.log("Newly due entries:", await checkDue(process.env));
