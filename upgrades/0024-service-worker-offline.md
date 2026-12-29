---
id: 0024-service-worker-offline
title: Keep pages for offline reading with a service worker
added: 2026-12-03
requires: [0008-environment-helpers, 0017-page-metadata]
assumes: [astro]
opt-in: true
---

## What and why

A service worker that keeps every page a reader opens, so it still opens without a connection (on a plane, on a bad signal), and shows an offline page listing the saved pages when the reader opens one that isn't saved. At install it also fetches the home page, the offline page and the build's stylesheets, scripts and fonts, so saved pages render properly.

- **Pages:** network first, so readers always get the latest version when they're online, and a new deploy needs no reload or update prompt. Only successful responses are kept, so redirects and the 404 page aren't.
- **`/_astro/` files:** cache first, since their names change whenever their content does.
- **Everything else on the site:** network first, with the cache as a fallback.
- **Not handled:** non-GET requests, other origins, `/sw.js` and `/api/`.

The worker is TypeScript, bundled with esbuild by a small Astro integration after each build, with the precache list filled in from the build output. Its decisions are in a separate module with tests. It's registered everywhere except local development, where it would serve stale Vite bundles; there, any worker left over from a production build at the same address is removed.

It's opt-in: ask the person, since it changes how the site behaves for readers. The personal website and the recipe site have run this version.

## Already has it?

The site registers a service worker (search for `serviceWorker.register`). If it's a different one (Workbox, `@vite-pwa/astro`), record `applied-differently` unless the person wants to switch.

## Reference files

- `src/service-worker.ts`: the worker
- `src/utils/serviceWorkerRouting.ts` and its test: `CACHE_NAMES`, `cacheStrategyFor`, `pageCacheKeys`, `pageTitleFromDocumentTitle`, `isPrecacheAsset`
- `src/integrations/serviceWorker.ts`: bundles it to `/sw.js` after the build
- `src/pages/offline.astro`: the offline page
- `src/layouts/Base.astro`: the two scripts at the end of `<body>`
- `astro.config.mjs`: `serviceWorker({ src: './src/service-worker.ts' })` in `integrations`
- `src/utils/isSitemapPage.ts`: `/offline` in `UNLISTED_PATHS`
- `package.json`: `esbuild` (dev dependency)
- `README.md`: "Offline reading", with how to remove it

## Steps

1. `pnpm add -D esbuild`, and copy the worker, the routing module and its test, the integration and the offline page. Restyle the offline page to match the site's other simple pages (its 404 page is a good model), keeping the `.saved-pages` section and the script. Its markup uses the template's layout and utility classes (`l-column`, `l-space-m`, `u-guttered-lg`, `u-step-1`, `u-muted`; `l-column` is called `l-stack` in a site that doesn't have revision 2 of `0026-agents-md-conventions` yet): check each against the site's CSS, since a class with the same name may do something else, and use the site's own.
   The page passes `noindex` to the base layout and uses `SITE_NAME`, both from `0017-page-metadata`. With the site's own form of that recipe, use its equivalents; if its layout has no way to keep a page out of search engines, add one.
2. In `pageTitleFromDocumentTitle`, match the suffix the site's layout adds to titles, and update its test.
3. Add the integration to the Astro config, and the two scripts to the end of the base layout's `<body>`.
4. Add `/offline` to the sitemap's exclusions, if the site has a sitemap (`0022-sitemap`).
5. If the site has server-rendered routes whose answers change (`prerender = false`), make sure `cacheStrategyFor` returns `undefined` for them, with a test. `/api/` is already excluded.
6. Add the README section.

## Adapting it

- **The site already had a different service worker:** keep the file name `/sw.js` if it was the same, so readers' browsers replace the old worker. Otherwise keep a tiny worker at the old URL that unregisters itself, or the old one stays installed.
- **The layout's title format differs** (such as "Site name - Page"): adjust `pageTitleFromDocumentTitle` and its tests.
- **Large images or media:** they're cached when viewed. If saved pages would take too much space, return `undefined` from `cacheStrategyFor` for them.
- **No `isLocalDev`** (without `0008-environment-helpers`): use `import.meta.env.DEV`.

## Check

`pnpm check` and `pnpm test` pass, and after `pnpm build`, `dist/client/sw.js` exists and the build logs "Service worker written to sw.js". Then serve the build (`npx wrangler dev`) and, in Chrome:

1. Open the home page, reload, and check DevTools > Application > Service workers shows `sw.js` activated.
2. In the Network panel, set "Offline". Reload: the home page still shows.
3. Open a page you haven't visited: the offline page shows, listing the home page.
4. Unregister the worker in DevTools afterwards, so it doesn't affect other projects at the same address.

## AGENTS.md

Add a section:

```markdown
## Offline Reading (Service Worker)

`src/service-worker.ts` is bundled to `/sw.js` by `src/integrations/serviceWorker.ts` after each build, and registered by `Base.astro` everywhere except local development (where it would serve stale Vite bundles). Pages are network first and kept for offline reading; `/_astro/` files are cache first; anything else on the site is network first. Its routing decisions are in `src/utils/serviceWorkerRouting.ts`, with tests: change them there. When the network is down, a page that isn't cached gets `src/pages/offline.astro`, which lists the cached pages. To throw away every cache, bump the versions in `CACHE_NAMES`. Server-rendered routes under `/api/` are never cached; add other live routes to `cacheStrategyFor`.
```
