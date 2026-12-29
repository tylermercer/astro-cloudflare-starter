---
id: 0005-wrangler-config-refresh
title: Refresh wrangler.jsonc and serve the 404 page for missing pages
added: 2026-12-03
requires: []
assumes: [astro, cloudflare-workers]
opt-in: false
---

## What and why

Four small changes to `wrangler.jsonc`, and a fifth for sites with server-rendered routes:

- **`$schema`** points editors at wrangler's JSON schema, so they autocomplete and check the config.
- **`compatibility_date`** moves from `2024-12-04` to `2026-08-20`, opting in to the Workers runtime fixes since. The template uses the newest date the `workerd` that comes with its wrangler supports.
- **`observability.enabled`** turns on Workers Logs, so `console.log` output and errors from SSR routes show up in the Cloudflare dashboard.
- **`assets.not_found_handling: "404-page"`** serves the built `404.html` (from `src/pages/404.astro`) with a 404 status for missing pages. Without it, a missing page gets a 404 with an empty body.
- **`assets.run_worker_first`** lists the paths of server-rendered routes, if the site has any. From compatibility date `2025-04-01` on (the `assets_navigation_prefers_asset_serving` flag), a browser's navigation to a path with no built file gets the 404 page from `not_found_handling` without the Worker running. A server-rendered page or endpoint opened in a browser (a login page, a link in an email) then shows the 404 page, though `fetch` calls and `curl` still reach it. Listing its path in `run_worker_first` runs the Worker for it first.

## Already has it?

`wrangler.jsonc` (or `wrangler.toml` / `wrangler.json`) has a `$schema` (JSON configs only), a `compatibility_date` of `2026-08-20` or later, observability enabled, and `not_found_handling` set under `assets`, with every server-rendered route's path in `run_worker_first`; and the site has a `src/pages/404.astro` (or `404.md`). Record `applied-differently` if most of these are there and the rest were left out on purpose. If everything is there except `run_worker_first`, and the site has server-rendered routes, apply step 6 only.

## Reference files

- `wrangler.jsonc`
- `src/pages/404.astro`: the not-found page, using the site's layout

## Steps

1. Add `"$schema": "node_modules/wrangler/config-schema.json"` as the first key.
2. Set `compatibility_date` to the template's, unless the site's is already later. The date can't be later than the `workerd` that comes with the site's wrangler supports, and a site that hasn't had `0015-upgrade-to-astro-7-4` may have a wrangler too old for the template's date. Find the newest date it supports with `grep -o 'compatibilityDate = "[^"]*"' node_modules/.pnpm/workerd@*/node_modules/workerd/lib/main.js`, and if that's earlier, use it: `0015-upgrade-to-astro-7-4` moves the date the rest of the way.
3. Add `"observability": { "enabled": true }`.
4. If the site has no 404 page, add one: copy `src/pages/404.astro` and make it fit the site's layout and styles. The template's page uses its layout classes: `l-column` is called `l-stack` in a site that doesn't have revision 2 of `0026-agents-md-conventions` yet.
5. Add `"not_found_handling": "404-page"` under `assets`, with the template's comment.
6. Find the site's server-rendered routes: `grep -rlE 'prerender\s*=\s*false' src/pages`, every page that doesn't set `prerender = true` if `output` in `astro.config.ts` is `'server'`, and routes that integrations add (an auth library's `/api/auth/*`, whose callbacks and emailed links are opened in a browser). If there are any, add `run_worker_first` under `assets`, listing their URL paths, with the comment `// Server-rendered routes. A browser's navigation to a path with no built file otherwise gets the 404 page without the Worker running. Add new server-rendered routes here.` Patterns match like this (checked with `wrangler dev`):
   - A path without `*` matches only itself: `"/login"` doesn't match `/login/`. List each route the way the site's links and `trailingSlash` serve it, and both forms (`"/login"`, `"/login/"`) when `trailingSlash` is `'ignore'` (Astro's default) and either may be linked.
   - `"/api/*"` matches `/api/` and everything below it, but not `/api` itself. An `index` route is served at its folder's path: `"/account/*"` covers `src/pages/account/index.astro` at `/account/`, and `/account` needs its own `"/account"` when the site links it that way (`trailingSlash: 'never'`, or `'ignore'`).
   - A `[param]` or `[...rest]` segment becomes `*`, which also works mid-path: `"/u/*/edit"`.
   - Wrangler refuses to start if one pattern makes another redundant (`"/api/login"` beside `"/api/*"`): keep the broader one.
   - Form posts are navigations too: an HTML `<form method="post">` to an unlisted endpoint gets a 405 from the asset server.

   Don't list the 404 page: `not_found_handling` needs a built `404.html`, so under `output: 'server'` give `src/pages/404.astro` `export const prerender = true`. Tell the person that a server-rendered route added later needs its path added to `run_worker_first`.

## Adapting it

- **`wrangler.toml`:** there's no `$schema`; set the others in TOML (`[observability]` / `enabled = true`, and `not_found_handling = "404-page"` under `[assets]`).
- **Compatibility date:** moving it forward can change runtime behavior for SSR routes and custom Worker code. Read the [compatibility flags](https://developers.cloudflare.com/workers/configuration/compatibility-flags/) that turned on between the old and new dates and say if any could affect the site. `assets_navigation_prefers_asset_serving` (`2025-04-01`) is the one that most often does, and step 6 handles it. Static pages aren't affected.
- **The site is a single-page app** that routes in the browser: it may want `"single-page-application"` instead. Ask. It needs `run_worker_first` for server-rendered routes just the same.
- **The site already has `run_worker_first`:** `true` runs the Worker first for every path, which covers the server-rendered routes; leave it. With a list, add any server-rendered paths missing from it.
- **Mostly server-rendered** (`output: 'server'` with few prerendered pages): rather than a long list that breaks when someone adds a route, run the Worker for everything except the static files, with negated patterns: `["/*", "!/_astro/*", "!/favicon.ico", ...]`, naming the folders and files in `dist/client` other than prerendered pages. A prerendered page then goes through the Worker, which serves it from the assets binding.
- **`run_worker_first: true`, or a pattern as broad as `/*`:** `public/_redirects` isn't read for the paths it covers (see `0029-anti-linkrot`), so move those redirects into `astro.config.ts`'s `redirects`.

## Check

`pnpm build`, then the built config (`dist/server/wrangler.json`, or the file `.wrangler/deploy/config.json` names as `configPath`) has the new values. Run `npx wrangler dev`, and check that `curl -i localhost:8787/no-such-page` returns 404 with the 404 page's HTML, and `/` returns 200. For each server-rendered route, `curl -s -o /dev/null -w '%{http_code}\n' -H 'sec-fetch-mode: navigate' localhost:8787/<path>` gives the route's own status, not 404, using a path the route serves, such as a real `id` for a dynamic route. If a route answers 404 itself, compare the body with `dist/client/404.html`: the asset server's 404 is that file. For an endpoint that takes form posts, also send `-X POST` with the header: a 405 there means the asset server answered, not the endpoint, so its path is missing from `run_worker_first`. Send the header: it's what makes `wrangler dev` treat the request as a browser's navigation, and without it every request reaches the Worker, so a missing `run_worker_first` goes unseen.

## AGENTS.md

If the site has server-rendered routes, add to the description of its output mode (in the template, the **Output Mode** item under "Astro Configuration"): "List each server-rendered route's path in `assets.run_worker_first` in `wrangler.jsonc`: a browser's navigation to a path with no built file otherwise gets the 404 page without the Worker running."
