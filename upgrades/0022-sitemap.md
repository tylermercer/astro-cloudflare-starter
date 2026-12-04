---
id: 0022-sitemap
title: Generate a sitemap and link it from robots.txt
added: 2026-12-03
requires: []
assumes: [astro]
opt-in: false
---

## What and why

A sitemap lists the site's pages for search engines, so they find new pages without waiting to follow a link to them. `@astrojs/sitemap` writes `sitemap-index.xml` (and `sitemap-0.xml`) at build time from the site's pages. Pages kept out of search engines (`noindex`) are left out through a tested filter, `isSitemapPage`, and `robots.txt` and the layout's head link to the sitemap so crawlers find it.

## Already has it?

The build writes a sitemap (`dist/client/sitemap-index.xml` or `sitemap.xml`).

## Reference files

- `astro.config.mjs`: `sitemap({ filter: isSitemapPage })` in `integrations`
- `src/utils/isSitemapPage.ts` and its test: `UNLISTED_PATHS`
- `src/pages/robots.txt.ts`: the `sitemapUrl` (from `0020-robots-ai-crawlers`)
- `src/layouts/Base.astro`: `<link rel="sitemap">`
- AGENTS.md: the sentence about `UNLISTED_PATHS` in "Page Metadata"

## Steps

1. Make sure `site` is set in the Astro config; the sitemap needs it.
2. `pnpm add @astrojs/sitemap`, copy `isSitemapPage.ts` and its test, and add the integration.
3. Put the paths of the site's `noindex` pages in `UNLISTED_PATHS` (search the site for `noindex`). Leave out pages the site generates but doesn't want found, such as drafts or an offline page.
4. Add the `<link rel="sitemap">` to the layout's head.
5. Link the sitemap from `robots.txt`: with the template's endpoint, pass `sitemapUrl` as the template does; with a `public/robots.txt`, add `Sitemap: https://<the site's domain>/sitemap-index.xml` at the end.

## Adapting it

- **Drafts or unpublished pages are built** (for example in PR deploys): filter them out in `isSitemapPage` too, as the personal website does, and add a test.
- **The site has server-rendered pages** (`prerender = false`): the sitemap only lists prerendered ones. Pass `customPages` to the integration for server-rendered pages that should be found.
- **The site has a hand-written sitemap:** replace it, after checking the generated one has the same pages.

## Check

`pnpm test` passes. After `pnpm build`, `dist/client/sitemap-0.xml` lists the site's pages with full URLs on the production domain, without the 404 page or other unlisted pages, and `dist/client/robots.txt` ends with the `Sitemap:` line.

## AGENTS.md

Where AGENTS.md says to pass `noindex` for pages kept out of search results (or, if it has no "Page Metadata" section, in its section on page metadata or search, or a new one), add:

```markdown
Also add their paths to `UNLISTED_PATHS` in `src/utils/isSitemapPage.ts`, so `@astrojs/sitemap` leaves them out of the sitemap.
```
