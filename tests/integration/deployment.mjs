import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkLive } from "../../scripts/deployment/check-live.ts";
import { outputPath } from "../../src/lib/routing/paths.ts";

export async function checkDeployment(t, { read, write, path, run }, cutoff) {
  await t.test("scheduled checks report missing posts, pages and trainings without network", () => {
    const index = read("llms.txt");
    const checkDue = () => run("tests/helpers/commands/due.ts", cutoff);
    for (const url of ["", "/blog/中文测试.md", "/about.md", "/trainings/java.md"]) {
      write(
        "index.txt",
        url
          ? index
              .split("\n")
              .filter((line) => !decodeURI(line).includes(url))
              .join("\n")
          : index,
      );
      write("output", "");
      checkDue();
      assert.equal(readFileSync(path("output"), "utf8"), "due=" + Boolean(url) + "\n");
    }
    write("index.txt", "<html>oops</html>");
    write("output", "");
    assert.throws(checkDue, /Unexpected llms/);
    assert.equal(readFileSync(path("output"), "utf8"), "");
  });

  await t.test(
    "live checks parse metadata and require the exact redirect and 404 status",
    async () => {
      const request = async (url) => {
        const name = new URL(url).pathname;
        if (name === "/__health_missing_page__/") return new Response(null, { status: 404 });
        return new Response(read(name === "/sitemap.xml" ? "sitemap-index.xml" : outputPath(name)));
      };
      const site = "https://site.test";
      assert.ok((await checkLive(site, request)) > 0);
      const replace = (path, response) =>
        checkLive(site, async (url) => (url === site + path ? response : request(url)));
      const canonical = "<link href='https://site.test/' rel='canonical'>";
      await replace("/", new Response(canonical));
      await replace(
        "/",
        new Response(canonical + "<meta name='robots' content='index, max-image-preview:none'>"),
      );
      await assert.rejects(
        replace("/", new Response(canonical + "<meta name='robots' content='none'>")),
        /indexing policy/,
      );
      await assert.rejects(
        replace("/", new Response(canonical + "<meta content='follow, NOINDEX' name='robots'>")),
        /indexing policy/,
      );
      await assert.rejects(
        replace(
          "/about-me/",
          new Response('<meta http-equiv="refresh" content="0;url=/about/wrong/">'),
        ),
        /Unexpected redirect/,
      );
      await replace("/about-me/", Response.redirect(site + "/about/", 301));
      await assert.rejects(
        replace("/about-me/", Response.redirect(site + "/about/wrong/", 302)),
        /Unexpected redirect/,
      );
      await assert.rejects(
        replace("/__health_missing_page__/", new Response("")),
        /instead of 404/,
      );
    },
  );
}
