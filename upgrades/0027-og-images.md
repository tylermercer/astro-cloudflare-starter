---
id: 0027-og-images
title: Generate an Open Graph image for each page
added: 2026-12-03
requires: [0014-prune-assets-cache, 0017-page-metadata]
assumes: [astro]
opt-in: false
---

## What and why

Links to the site get a large preview image in chat apps and social media, instead of a bare title. Each image is 1200×630 and shows the page's title and description under the site's wordmark, in the site's colors and font. An image can't follow the reader's theme, so it uses one: the template's light theme, since light is its main one. A dark-first site should use its dark theme. It's rendered at build time, so nothing runs per request.

- `src/pages/og-images/[...page].png.ts` renders an image for each page in `ogImagePages()`, with `lib/og-image/OgImageRenderer.ts` (Satori to SVG, then sharp to PNG).
- `Base.astro` links each page's image when it doesn't pass its own `image`. Pages not listed in `ogImagePages()` use the home page's, and `noindex` pages get none. It also writes the image's type and size, and alt text from the image's own title and description.
- Images are cached in `assets-cache/og-images`, so a build only renders the images whose text has changed. The cache key includes the template's source, the site's name and its colors, so a design change renders them all again. CI's cache pruning (`0014-prune-assets-cache`) clears out images of deleted pages.
- Rendering needs Node (`sharp`, `fs`), and the Cloudflare adapter prerenders in workerd by default, so the adapter gets `prerenderEnvironment: 'node'`.
- The template no longer uses `lib/plugins/vite/rawFonts.js`, which fails under Astro 7's bundler because it uses `fs` without importing it. The renderer reads its fonts with `fs` instead.

## Already has it?

The built home page has an `og:image` pointing at an image the site generates. Sites that render OG images their own way, such as the personal website's `src/pages/og-images/` routes for each collection, count as `applied-differently`; at most, take the alt text and the `og:image:type`, `og:image:width` and `og:image:height` tags from the template's `Base.astro`.

A site whose default `og:image` is one static image, made by hand, doesn't have the feature: apply the recipe. Ask the person whether to keep the static image for the home page (pass it as the home page's `image`), or replace it with the generated one.

## Reference files

- `src/pages/og-images/[...page].png.ts`: the route
- `src/pages/og-images/_og-utils/pages.ts`: `ogImagePages()`, the pages with their own image
- `src/pages/og-images/_og-utils/renderer.ts`: fonts, colors and the cache
- `src/pages/og-images/_og-utils/OgImage.astro`: the design
- `src/utils/ogImagePath.ts` and its test: where each page's image is served
- `src/layouts/Base.astro`: the default image and its tags
- `astro.config.mjs`: `prerenderEnvironment: 'node'`, and the raw fonts plugin removed
- `lib/og-image/OgImageRenderer.ts` and `lib/cache/BufferCache.ts`: the shared renderer and cache
- `DESIGN.md`: "Open Graph images"

## Steps

1. Add `sharp: true` to `allowBuilds` in `pnpm-workspace.yaml` first, if it isn't there: pnpm 11 stops `pnpm add sharp` with `ERR_PNPM_IGNORED_BUILDS`, and writes a placeholder `sharp` entry there that a second `sharp` line would duplicate (if it already did, replace the placeholder with `true`). Then `pnpm add satori satori-html sharp @fontsource/figtree`, at the versions in the template's `package.json`. Use the static Fontsource package of the site's own font instead of `@fontsource/figtree`: Satori can't read the `.woff2` files of the variable packages. The patch's `package.json` usually conflicts as a whole, so add them with pnpm rather than resolving it.
2. Copy `src/utils/ogImagePath.ts` and its test, and the `src/pages/og-images/` folder.
3. In `ogImagePages()`, list the site's pages that should have their own image. Map each content collection's entries to their paths, titles and descriptions, as the comment there shows. Pages not listed get the home page's image.
4. In `OgImage.astro`, use the site's wordmark and design, and in `renderer.ts`, its font and its gray (`$grayColor` in the theme).
5. In the base layout, default `image` to the generated one as the template's `Base.astro` does, with the type, size and alt text tags.
6. Set `prerenderEnvironment: 'node'` on the Cloudflare adapter, and make sure `astro/container`, `sharp`, `fs` and `crypto` are in `vite.ssr.external`. Remove `rawFonts` from the Vite plugins if nothing else imports `.woff` files.
7. Add the "Open Graph images" entry to DESIGN.md if the site has one.

## Adapting it

- **The site already passes an `image` on some pages** (a post's cover photo, say): keep passing it. The generated image is only the default.
- **No `baseUrl` in `tsconfig.json`:** `renderer.ts` and `Base.astro` import `lib/...` bare, which resolves only with the template's `"baseUrl": "."`. Make those imports relative (or use the site's alias for `lib`) rather than adding `baseUrl`.
- **The site's colors aren't Radix scales:** `renderer.ts` generates `OG_IMAGE_COLORS` from `THEME_COLOR` and `$grayColor` with `generateRadixColors`. Replace that whole block with the site's own values for the same roles (background, surface, border, secondary and primary text, accent), as hex: Satori can't read custom properties. Keep `OG_IMAGE_COLORS` going into the cache key, so a color change renders the images again.
- **A dark-first site:** use its dark theme's colors in `renderer.ts`, and say so in DESIGN.md.
- **Trailing slashes:** `Base.astro` finds a page's image by an exact match of `Astro.url.pathname` against the paths in `ogImagePages()`, so they need the same trailing slash (or none) as the built pages' URLs, which follow the site's `trailingSlash` and `build.format`. A mismatch doesn't fail: the page quietly gets the home page's image. The Check catches it.
- **Mixed text in the design:** Satori makes every element a flex box, so a run of italics or a link inside a sentence doesn't wrap with the text around it, and `line-clamp` may not add an ellipsis. Keep each text block to one style, or, if the design needs mixed styles, set the text word by word as separate elements; shorten long text in code (cut it at a word and add `…`) rather than relying on `line-clamp`.
- **The site's font isn't on Fontsource:** point `font()` in `renderer.ts` at the site's own `.woff`, `.ttf` or `.otf` files.
- **No `lib` submodule:** copy `lib/og-image/` and `lib/cache/` from the template into the site's helpers, along with anything else from `lib` they import.
- **No `assets-cache` pruning:** the cache still works, but images of deleted pages pile up. Apply `0014-prune-assets-cache`, or clear the folder now and then.
- **Another adapter, or none:** leave out `prerenderEnvironment`. Static builds already prerender in Node.
- **Server-rendered pages** can't be listed in `ogImagePages()`, since its images are built ahead of time. Pass them an `image`, or leave them on the home page's.
- **Applying the patch:** `Base.astro` and `astro.config.mjs` conflict wherever the site has changed their head tags or adapter options. Keep the site's lines and add the template's.

## Check

`pnpm check`, `pnpm test` and `pnpm build` pass. `dist/client/og-images/home.png` (or `dist/og-images/home.png` without the Cloudflare adapter) is a 1200×630 image showing the site's name and description in its colors and font. Each page in `ogImagePages()` has its own image, and its built page links it. `grep -rl 'og-images/home.png' dist --include=*.html` lists the pages using the home page's image: if one of them is in `ogImagePages()`, its path doesn't match (see **Trailing slashes**). The built home page has `og:image` with the production URL of `/og-images/home.png`, `og:image:width` 1200 and `og:image:height` 630, and the 404 page has no `og:image`. A second `pnpm build` renders no images again: `ls assets-cache/og-images | wc -l` gives the same count before and after it. (Don't compare modification times: the cache touches every entry it reads, so they all change on each build.) In `astro dev`, `/og-images/home.png` shows the image.

## AGENTS.md

In the section on page metadata, change "for pages with a preview image, `image` and `imageAlt`" to "`image` and `imageAlt` for a page with its own preview image (otherwise it gets a generated one: see below)", and add a section after it:

```markdown
## Open Graph Images

Every page that isn't `noindex` gets a generated 1200×630 link preview image, unless it passes its own `image`. `src/pages/og-images/[...page].png.ts` renders one at build time for each page in `ogImagePages()` (`src/pages/og-images/_og-utils/pages.ts`), at `ogImagePath()` from `src/utils/ogImagePath.ts` (`/og-images/home.png`, `/og-images/posts/hello.png`), and other pages use the home page's. To give pages their own, add them to `ogImagePages()`, mapping a content collection's entries to their paths, titles and descriptions.

- **Design:** `_og-utils/OgImage.astro`, rendered to PNG by Satori with `lib/og-image/OgImageRenderer.ts`. Satori supports only some CSS (every element is a flexbox, no custom properties), so `_og-utils/renderer.ts` passes in the theme's colors and the site's name. It reads Figtree from Fontsource's static `.woff` files, since Satori can't read `.woff2`. Text doesn't flow across elements, so keep each text block to one style. Open `/og-images/home.png` in `astro dev` to see a change.
- **Cache:** images are cached in `assets-cache/og-images`, keyed on their text, the template's source, the site's name and its colors, so changing any of them renders them again.
- **Node at build time:** rendering needs `sharp` and `fs`, so `astro.config.mjs` sets the Cloudflare adapter's `prerenderEnvironment: 'node'`. Prerendered routes can use Node; server-rendered routes still run in workerd.
```

If AGENTS.md describes the Vite configuration as loading raw fonts for OG images, drop that.
