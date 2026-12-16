// GitHub-style Markdown alerts. Only known types become CSS classes.
export const callouts = {
  name: "article-alerts",
  element: {
    filter: ["blockquote"],
    visit(node, ctx) {
      const first = node.children.find((child) => child.tagName === "p");
      const text = first?.children?.[0]?.value;
      const marker = text?.match(/^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION|INFO)\]\s*/i);
      if (!marker) return;
      const type = marker[1].toLowerCase();
      const content = text.slice(marker[0].length);
      const children = node.children.map((child) =>
        child === first
          ? { ...first, children: [{ type: "text", value: content }, ...first.children.slice(1)] }
          : child,
      );
      ctx.replaceNode(node, {
        type: "element",
        tagName: "blockquote",
        properties: { className: ["alert", "alert-" + type] },
        children: [
          {
            type: "element",
            tagName: "p",
            properties: { className: ["alert__title"] },
            children: [{ type: "text", value: type }],
          },
          ...children,
        ],
      });
    },
  },
};
