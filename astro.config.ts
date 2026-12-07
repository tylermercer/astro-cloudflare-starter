import cloudflare from "@astrojs/cloudflare";
import { defineConfig, envField } from 'astro/config';
import { FontaineTransform } from 'fontaine';
import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import { generateRadixColorsSassFunctions } from "./lib/plugins/sass/radix-ui-colors/generateRadixColorsSassCustomFunction";
import { markdownOptions } from './src/markdownOptions.ts';
import isSitemapPage from './src/utils/isSitemapPage.ts';
import devHostname from './src/integrations/devHostname.ts';
import serviceWorker from './src/integrations/serviceWorker.ts';
import antiLinkrot from './src/integrations/antiLinkrot.ts';
import { isStrictLinkCheckBuild } from './src/utils/buildEnv.ts';

// https://astro.build/config
export default defineConfig({
  // The site's address, which canonical, sitemap and Open Graph URLs start with.
  site: 'https://astroflare.tylermercer.net',
  env: {
    schema: {
      // The commit being built, logged in the browser console. Set by CI.
      PUBLIC_COMMIT_HASH: envField.string({ context: "client", access: "public", optional: true }),
      // Set by CI when building a pull request's preview deploy (see src/utils/env.ts).
      IS_PR_DEPLOY: envField.boolean({ context: "client", access: "public", default: false }),
      // Set when a coding agent builds the site to check its work.
      CLAUDE_ENV: envField.boolean({ context: "client", access: "public", default: false }),
    },
  },
  adapter: cloudflare({
    // Prerender static pages in Node rather than workerd, so build-time code can use Node: the
    // Open Graph images (src/pages/og-images/) render with sharp and read their fonts from disk.
    // Server-rendered routes still run in workerd.
    prerenderEnvironment: 'node',
  }),
  integrations: [
    // Writes sitemap-index.xml, which robots.txt links to. Pages kept out of search engines are
    // listed in src/utils/isSitemapPage.ts.
    sitemap({ filter: isSitemapPage }),
    // Fails the build if a page in production's sitemap (fetched from `site`) is now neither in the
    // sitemap nor redirected, so links to it don't break. Must come after sitemap(). CI builds are
    // strict: they fail if production's sitemap can't be read, where local builds only warn.
    antiLinkrot({ strict: isStrictLinkCheckBuild() }),
    // Prints the dev server's address as astroflare.localhost, so this site's cookies and storage
    // don't mix with other projects'.
    devHostname('astroflare'),
    // Builds the service worker (src/service-worker.ts), which keeps pages for offline reading.
    serviceWorker({ src: './src/service-worker.ts' }),
  ],
  // The site doesn't use Astro sessions. Without this, the Cloudflare adapter adds a SESSION KV
  // binding, which Workers Previews (`wrangler preview`) can't deploy because previews don't
  // inherit production bindings. Remove it if you start using sessions, and give previews their
  // own KV namespace under `previews` in wrangler.jsonc.
  session: false,
  markdown: {
    // Sätteri, a fast Markdown processor written in Rust. Its options (and any plugins) are in
    // src/markdownOptions.ts.
    processor: satteri(markdownOptions),
  },
  vite: {
    plugins: [
      // Adds size-adjusted local fallback faces ("Figtree Variable fallback") for the web fonts,
      // so text doesn't shift when they load. Fontaine can't rewrite font stacks kept in custom
      // properties, so the stacks in src/styles/theme.scss name the fallbacks themselves. It
      // picks sans-serif fallbacks unless told otherwise: list them under `fallbacks` for a serif,
      // e.g. { 'EB Garamond Variable': ['Times New Roman', 'Georgia'] }.
      //
      // It generates a set of fallbacks per @font-face, and the set for a Fontsource font's
      // latin-ext subset is sized wrongly (about 140%) because that file lacks the basic Latin
      // letters it measures. Fontsource declares the latin subset last, and of identical faces the
      // last wins, so the correct set is the one used. Check this when adding a font: in the
      // browser, the same text in "<family>" and "<family> fallback" should be about as wide.
      FontaineTransform.vite({ fallbacks: {} }),
    ],
    ssr: {
      external: [
        'astro/container',
        'crypto',
        'fs',
        'path',
        'sharp',
        'esbuild',
      ].flatMap(id => [id, `node:${id}`]),
    },
    css: {
      preprocessorOptions: {
        scss: {
          functions: {
            ...generateRadixColorsSassFunctions
          }
        }
      }
    },
  },
});