import { readFileSync } from "node:fs";
import { checkDue } from "../../../scripts/deployment/check-due.ts";
await checkDue(
  { SITE_URL: process.env.SITE_URL, GITHUB_OUTPUT: "output" },
  async () => new Response(readFileSync("index.txt", "utf8")),
  new Date(process.argv[2]),
);
