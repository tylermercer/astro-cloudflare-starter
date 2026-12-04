---
id: 0005-wrangler-config-refresh
title: Refresh wrangler.jsonc and serve the 404 page for missing pages
added: 2026-12-03
requires: []
assumes: [astro, cloudflare-workers]
opt-in: false
---

## What and why

Four small changes to `wrangler.jsonc`:

- **`$schema`** points editors at wrangler's JSON schema, so they autocomplete and check the config.
- **`compatibility_date`** moves from `2024-12-04` to `2026-08-20`, opting in to the Workers runtime fixes since. The template uses the newest date the `workerd` that comes with its wrangler supports.
- **`observability.enabled`** turns on Workers Logs, so `console.log` output and errors from SSR routes show up in the Cloudflare dashboard.
- **`assets.not_found_handling: "404-page"`** serves the built `404.html` (from `src/pages/404.astro`) with a 404 status for missing pages. Without it, a missing page gets a 404 with an empty body.

## Already has it?

`wrangler.jsonc` (or `wrangler.toml` / `wrangler.json`) has a `$schema` (JSON configs only), a `compatibility_date` of `2026-08-20` or later, observability enabled, and `not_found_handling` set under `assets`; and the site has a `src/pages/404.astro` (or `404.md`). Record `applied-differently` if most of these are there and the rest were left out on purpose.

## Reference files

- `wrangler.jsonc`
- `src/pages/404.astro`: the not-found page, using the site's layout

## Steps

1. Add `"$schema": "node_modules/wrangler/config-schema.json"` as the first key.
2. Set `compatibility_date` to the template's, unless the site's is already later. The date can't be later than the `workerd` that comes with the site's wrangler supports, and a site that hasn't had `0015-upgrade-to-astro-7-4` may have a wrangler too old for the template's date. Find the newest date it supports with `grep -o 'compatibilityDate = "[^"]*"' node_modules/.pnpm/workerd@*/node_modules/workerd/lib/main.js`, and if that's earlier, use it: `0015-upgrade-to-astro-7-4` moves the date the rest of the way.
3. Add `"observability": { "enabled": true }`.
4. If the site has no 404 page, add one: copy `src/pages/404.astro` and make it fit the site's layout and styles.
5. Add `"not_found_handling": "404-page"` under `assets`, with the template's comment.

## Adapting it

- **`wrangler.toml`:** there's no `$schema`; set the others in TOML (`[observability]` / `enabled = true`, and `not_found_handling = "404-page"` under `[assets]`).
- **Compatibility date:** moving it forward can change runtime behavior for SSR routes and custom Worker code. Read the [compatibility flags](https://developers.cloudflare.com/workers/configuration/compatibility-flags/) that turned on between the old and new dates and say if any could affect the site. Static pages aren't affected.
- **The site is a single-page app** that routes in the browser: it may want `"single-page-application"` instead. Ask.

## Check

`pnpm build`, then `dist/client/wrangler.json` (or wherever the adapter writes the built config) has the new values. Run `npx wrangler dev`, and check that `curl -i localhost:8787/no-such-page` returns 404 with the 404 page's HTML, and `/` returns 200.

## AGENTS.md

Nothing.
