// Article alerts and box icons adapted from SivaLabs (Apache-2.0).
import icons from "../../src/components/content/box-icons.json" with { type: "json" };

const element = (tagName, properties, children) => ({
  type: "element",
  tagName,
  properties,
  children,
});
const text = (value) => ({ type: "text", value });

function box(type, children) {
  const { viewBox, d } = icons[type];
  const icon = element("svg", { viewBox, "aria-hidden": "true" }, [element("path", { d }, [])]);
  return element("div", { className: ["box-shortcode", type] }, [
    element("span", { className: ["icon-box"] }, [icon]),
    ...children,
  ]);
}

// Only the marker line is the title. Keep inline formatting on both sides of the break.
function splitTitle(nodes) {
  const title = [];
  for (const [i, child] of nodes.entries()) {
    if (child.tagName === "br") return [title, nodes.slice(i + 1)];
    if (child.type === "text" && child.value.includes("\n")) {
      const [line, ...rest] = child.value.split("\n");
      if (line.trim()) title.push(text(line));
      return [title, [text(rest.join("\n")), ...nodes.slice(i + 1)]];
    }
    if (child.type !== "text" || child.value.trim()) title.push(child);
  }
  return [title, []];
}

export const callouts = {
  name: "article-alerts",
  element: {
    filter: ["blockquote"],
    visit(node, ctx) {
      const first = node.children.find((child) => child.type === "element");
      if (first?.tagName !== "p") return;
      const start = first.children[0]?.value;
      const marker = start?.match(/^\[!(BOX-)?(NOTE|TIP|WARNING|IMPORTANT|CAUTION|INFO)\][ \t]*/i);
      if (!marker) return;
      const type = marker[2].toLowerCase();
      const isBox = Boolean(marker[1]);
      if (isBox && !Object.hasOwn(icons, type)) return;
      const nodes = [text(start.slice(marker[0].length)), ...first.children.slice(1)];
      const [title, body] = isBox ? [[], nodes] : splitTitle(nodes);
      const children = node.children.flatMap((child) => {
        if (child !== first) return [child];
        return body.some((item) => item.type !== "text" || item.value.trim())
          ? [{ ...first, children: body }]
          : [];
      });
      if (isBox) return ctx.replaceNode(node, box(type, children));
      const heading = title.length ? title : [text(type[0].toUpperCase() + type.slice(1))];
      ctx.replaceNode(
        node,
        element("blockquote", { className: ["alert", "alert-" + type] }, [
          element("p", { className: ["alert__title"] }, heading),
          ...children,
        ]),
      );
    },
  },
};

export const tables = {
  name: "scrollable-tables",
  element: {
    filter: ["table"],
    visit(node, ctx) {
      ctx.replaceNode(node, element("div", { className: ["table-scroll"] }, [node]));
    },
  },
};
