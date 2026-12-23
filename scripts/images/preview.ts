import { resolve, sep } from "node:path";
import type { AstroIntegration } from "astro";
import { optimizeImages } from "./optimize.ts";
import { planImages } from "./plan.ts";

export async function previewImages() {
  await optimizeImages(await planImages("dev"));
}

export const localPreview: AstroIntegration = {
  name: "local-preview",
  hooks: {
    "astro:config:setup"({ command, updateConfig }) {
      updateConfig({
        vite: { define: { "import.meta.env.LOCAL_PREVIEW": command === "dev" ? "true" : "false" } },
      });
    },
    async "astro:server:setup"({ server, logger }) {
      await previewImages();
      // Resolve preview assets before Vite's public directory, even during a separate build.
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/(?:preview-)?images\//.test(req.url)) req.url = "/.astro" + req.url;
        next();
      });
      const root = resolve("raw-images");
      server.watcher.add(root);
      let timer: ReturnType<typeof setTimeout>;
      let queue = Promise.resolve();
      server.watcher.on("all", (_event, path) => {
        if (!resolve(path).startsWith(root + sep)) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          queue = queue
            .then(async () => {
              await previewImages();
              server.ws.send({ type: "full-reload" });
            })
            .catch((error) => logger.error(String(error)));
        }, 100);
      });
      server.httpServer?.once("close", () => clearTimeout(timer));
    },
  },
};
