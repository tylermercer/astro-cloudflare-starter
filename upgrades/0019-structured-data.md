---
id: 0019-structured-data
title: Add schema.org structured data for the site and its pages
added: 2026-12-03
requires: [0017-page-metadata]
assumes: [astro]
opt-in: false
---

## What and why

Search engines read [schema.org](https://schema.org) structured data (JSON-LD in a `<script type="application/ld+json">`) to show richer results: the site's name, a post's date and author, breadcrumbs. This recipe adds typed helpers (with `schema-dts`) and a `schemas` prop on the base layout, which renders a page's schemas and adds a `WebSite` schema on the home page.

The helpers make every URL absolute (schema.org consumers want full URLs) and escape `<` when serializing, so a title containing `</script>` can't end the tag early.

## Already has it?

The site renders `application/ld+json` scripts: at least a `WebSite` schema on the home page, and schemas for its main content type (such as `BlogPosting` on posts). Sites using `astro-seo-schema` or hand-written JSON-LD count as `applied-differently` if the URLs are absolute and `<` is escaped.

## Reference files

- `src/utils/schema.ts` and its test: `getWebSiteSchema`, `getBlogPostingSchema`, `getBreadcrumbSchema`, `absoluteUrl`, `toJsonLd`
- `src/layouts/Base.astro`: the `schemas` prop and the JSON-LD script
- `package.json`: `schema-dts` (dev dependency)

## Steps

1. `pnpm add -D schema-dts`, and copy `schema.ts` and its test.
2. Add the `schemas` prop and the JSON-LD script to the base layout, with the home page's `WebSite` schema built from the site's name and description (`0017-page-metadata`).
3. For each kind of content page, pass the right schemas: posts get `getBlogPostingSchema(...)` (with the post's dates, preview image and author) and, where the site has sections, `getBreadcrumbSchema(...)`. Ask the person who the author is, if the site doesn't say: a `Person` with `name` and `url`, and optionally `sameAs` links to their profiles.
4. If the site already writes JSON-LD by hand, replace it with the helpers.

## Adapting it

- **Titles or descriptions contain Markdown** (such as `*emphasis*`): structured data wants plain text. Strip it before passing it in (`lib/unMarkdown` does this).
- **Other content types** (recipes, events, products, how-tos): `schema-dts` has types for them; add a helper in the same style, with a test.
- **The site has no `site` in its Astro config:** `Astro.site` is undefined and the home page schema is skipped. Set `site` (see `0017-page-metadata`).

## Check

`pnpm check` and `pnpm test` pass. After `pnpm build`, `dist/` has a JSON-LD script with the `WebSite` schema in the home page's HTML, and a content page's HTML has its schemas, with absolute URLs. Pasting the JSON into the [Schema Markup Validator](https://validator.schema.org/) reports no errors.

## AGENTS.md

Add a section:

```markdown
## Structured Data (schema.org)

`src/utils/schema.ts` builds schema.org JSON-LD, typed with `schema-dts`. Pass a page's schemas to `Base.astro` through its `schemas` prop; it renders them in one `<script type="application/ld+json">` and adds the `WebSite` schema on the home page. The helpers take the site's URL (`Astro.site`) and make every URL absolute; serialize with `toJsonLd`, which escapes `<`.
```
