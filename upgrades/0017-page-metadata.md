---
id: 0017-page-metadata
title: Give every page a title, description, canonical link and link preview tags
added: 2026-12-03
requires: []
assumes: [astro]
opt-in: false
---

## What and why

Older versions of the template's `Base.astro` had a fixed `<title>Astro Basics</title>` and nothing else in the head. This recipe has the layout write, for every page:

- a `<title>` of "Page title | Site name" (just the site name on the home page), from a tested `formatPageTitle` util;
- a meta description, defaulting to `SITE_DESCRIPTION` in `src/site.ts`;
- a canonical link, so search engines don't treat the same page at different URLs as different pages (left out on `noindex` pages);
- Open Graph and Twitter tags, so links to the page get a proper preview in chat apps and social media, with an image when the page passes one;
- `<meta name="robots" content="noindex">` for pages that pass `noindex`, such as the 404 page.

## Already has it?

The layout (or a head component) writes a per-page `<title>`, a meta description, a canonical link and `og:title`/`og:description`. Sites that use `astro-seo` or a similar package for this count as `applied-differently`.

## Reference files

- `src/layouts/Base.astro`: the `Props` interface and the head tags
- `src/utils/formatPageTitle.ts` and its test
- `src/site.ts`: `SITE_NAME` and `SITE_DESCRIPTION`
- `src/pages/404.astro`: `title` and `noindex`
- `scripts/init.ts`: asks for the description (template only)

## Steps

1. Make sure `site` is set in the Astro config to the production URL. Canonical and image URLs are built from it.
2. Add `SITE_NAME` and `SITE_DESCRIPTION` to the site's constants (or `src/site.ts`), using the site's real name and a one-sentence description. Ask the person for the description if nothing in the site gives one.
3. Copy `formatPageTitle` and its test.
4. Add the props and head tags to the site's base layout. If several layouts wrap it, pass the props through them.
5. Go through the site's pages and give each its `title` (and a `description`, where the page has its own summary, such as a post's). Pass `noindex` on the 404 page and any pages that shouldn't be found by search.

## Adapting it

- **The site already sets some of these tags:** keep one copy of each. Duplicate `og:title` or description tags confuse link previews.
- **The site generates OG images** (for example with `lib/og-image`): pass the generated image's path as `image` on each page.
- **The title format:** if the site's titles use another separator (" – ", " · "), keep its separator in `formatPageTitle` and its test.
- **Posts:** pass `ogType="article"`.

## Check

`pnpm check`, `pnpm test` and `pnpm build` pass. In `dist/`, the home page's `<title>` is the site name, another page's is "Its title | Site name", every page has a description, the 404 page has `noindex` and no canonical link, and other pages have a canonical link with the production URL. Pasting a deployed page's URL into a link preview checker (such as opengraph.xyz) shows its title and description.

## AGENTS.md

Add a section:

```markdown
## Page Metadata

`src/layouts/Base.astro` writes each page's `<title>`, description, canonical link, and Open Graph and Twitter tags for link previews. Pass `title` (the page's own; the site name is added, and the home page leaves it out), `description` (defaults to `SITE_DESCRIPTION`), and for pages with a preview image, `image` and `imageAlt`. Pass `noindex` for pages that shouldn't be in search results, such as the 404 page. Use `ogType="article"` for posts.
```
