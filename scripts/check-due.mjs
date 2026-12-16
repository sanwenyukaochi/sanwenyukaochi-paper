import { appendFileSync } from "node:fs";
import { articles } from "./articles.mjs";
import { markdownPath } from "../src/lib/paths.ts";

export function hasDuePost(posts, deployed) {
  return posts.some((post) => post.published && !deployed.has(markdownPath(post.url)));
}
if (import.meta.main) {
  if (!process.env.SITE_URL)
    throw Error("Configure the SITE_URL repository variable for scheduled publishing.");
  const response = await fetch(new URL("/llms.txt", process.env.SITE_URL), {
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error("Cannot verify deployed articles: " + response.status);
  const index = await response.text();
  if (!index.includes("## All articles")) throw Error("Unexpected deployed index");
  const deployed = new Set(
    [...index.matchAll(/^[-] .*\((https?:\/\/[^\s]+\.md)\)$/gm)].map((m) =>
      decodeURI(new URL(m[1]).pathname),
    ),
  );
  const due = hasDuePost(articles(), deployed);
  console.log("Newly due posts:", due);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "due=" + due + "\n");
}
