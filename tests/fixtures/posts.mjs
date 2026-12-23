import assert from "node:assert/strict";
import { readMarkdown, serializeMarkdown } from "../../scripts/authoring/articles.ts";
export const privateMarker = "private-sentinel";

export function writePosts(write) {
  const post = (name, data, body) =>
    write("src/content/blog/" + name + ".md", serializeMarkdown(data, body));
  const draft = readMarkdown("tests/fixtures/example-draft.md");
  assert.equal(draft.data.draft, true);
  const hidden = {
    ...draft.data,
    canonical: "https://example.org/original/",
    title: privateMarker,
    tags: [privateMarker],
  };
  const body = privateMarker + "\n\n" + draft.body;
  post("draft/forgot", { ...hidden, draft: false }, body);
  post("release/flagged", hidden, body);
  post("release/work in progress", hidden, body);
  post(
    "release/future",
    { ...hidden, draft: undefined, date: "2999-01-01", image: "/images/common/100%.webp" },
    body,
  );
  post(
    "release/2026-01-01-中文测试",
    {
      title: "中文测试",
      description: "Unicode route",
      image: "/images/published.webp",
      date: "2026-01-01",
      updated: "2026-02-02",
      canonical: "https://example.org/original/",
      tags: ["中文", "Java", "java", "中文"],
      categories: ["Backend", " backend "],
    },
    [
      "> [!TIP]\n> **Try** it",
      "> [!WARNING] **Important** notice\n> Make a backup.",
      "> [!BOX-INFO]\n> Read **carefully**.\n>\n> Second paragraph.",
      "| A | B |\n|---|---|\n| 1 | 2 |",
      "> Normal",
      '<audio controls src="/audio/demo.mp3"></audio>',
      '<iframe title="Tutorials" src="https://www.youtube-nocookie.com/embed/videoseries?list=PLdemo" allowfullscreen></iframe>',
    ].join("\n\n"),
  );
  write("public/audio/demo.mp3", "sample");
  write(
    "src/content/trainings/java.md",
    serializeMarkdown(
      { title: "Java class", date: "2025-01-01" },
      "Read the **course** [notes](/about/).",
    ),
  );
  write(
    "src/content/trainings/future.md",
    serializeMarkdown({ ...hidden, date: "2999-01-01", draft: false }),
  );
}
