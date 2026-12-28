import type { AstroIntegration } from "astro";
import { build } from "esbuild";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { OFFLINE_PATH, isPrecacheAsset } from "../utils/serviceWorkerRouting.ts";

/**
 * Bundles the service worker (TypeScript, which may import from src/) to /sw.js after each build,
 * with the list of URLs to precache filled in from the build output.
 *
 * There's no dev server route: Base.astro only registers the worker outside local development,
 * since in development it would cache Vite's bundles and serve stale copies.
 */
export default function serviceWorker(options: { src: string }): AstroIntegration {
  let root: URL;

  return {
    name: "service-worker",
    hooks: {
      "astro:config:setup": ({ config }) => {
        root = config.root;
      },
      "astro:build:done": async ({ dir, logger }) => {
        const outDir = fileURLToPath(dir);

        let assets: string[] = [];
        try {
          assets = (await readdir(join(outDir, "_astro")))
            .filter(isPrecacheAsset)
            .map((file) => `/_astro/${file}`);
        } catch {
          logger.warn("No _astro directory found; the service worker will precache pages only.");
        }
        const precacheUrls = ["/", OFFLINE_PATH, ...assets];

        await build({
          entryPoints: [fileURLToPath(new URL(options.src, root))],
          outfile: join(outDir, "sw.js"),
          bundle: true,
          minify: true,
          format: "iife",
          platform: "browser",
          target: "es2022",
          logLevel: "error",
          tsconfig: fileURLToPath(new URL("./tsconfig.json", root)),
          define: {
            __PRECACHE_URLS__: JSON.stringify(precacheUrls),
          },
        });
        logger.info(`Service worker written to sw.js, precaching ${precacheUrls.length} URLs.`);
      },
    },
  };
}
