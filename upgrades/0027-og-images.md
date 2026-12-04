---
id: 0027-og-images
title: Generate an Open Graph image for each page
added: 2026-12-03
requires: [0014-prune-assets-cache, 0017-page-metadata]
assumes: [astro]
opt-in: false
---

## What and why

Links to the site get a large preview image in chat apps and social media, instead of a bare title. Each image is 1200×630 and shows the page's title and description under the site's wordmark, in the site's light theme colors and font. It's rendered at build time, so nothing runs per request.

- `src/pages/og-images/[...page].png.ts` renders an image for each page in `ogImagePages()`, with `lib/og-image/OgImageRenderer.ts` (Satori to SVG, then sharp to PNG).
- `Base.astro` links each page's image when it doesn't pass its own `image`. Pages not listed in `ogImagePages()` use the home page's, and `noindex` pages get none. It also writes the image's type and size, and alt text from the image's own title and description.
- Images are cached in `assets-cache/og-images`, so a build only renders the images whose text has changed. The cache key includes the template's source, the site's name and its colors, so a design change renders them all again. CI's cache pruning (`0014-prune-assets-cache`) clears out images of deleted pages.
- Rendering needs Node (`sharp`, `fs`), and the Cloudflare adapter prerenders in workerd by default, so the adapter gets `prerenderEnvironment: 'node'`.
- The template no longer uses `lib/plugins/vite/rawFonts.js`, which fails under Astro 7's bundler because it uses `fs` without importing it. The renderer reads its fonts with `fs` instead.

## Already has it?

The built home page has an `og:image` pointing at an image the site generates. Sites that render OG images their own way, such as the personal website's `src/pages/og-images/` routes for each collection, count as `applied-differently`; at most, take the alt text and the `og:image:type`, `og:image:width` and `og:image:height` tags from the template's `Base.astro`.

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

1. `pnpm add @fontsource/figtree` (or the static Fontsource package of the site's own font: Satori can't read the `.woff2` files of the variable packages).
2. Copy `src/utils/ogImagePath.ts` and its test, and the `src/pages/og-images/` folder.
3. In `ogImagePages()`, list the site's pages that should have their own image. Map each content collection's entries to their paths, titles and descriptions, as the comment there shows. Pages not listed get the home page's image.
4. In `OgImage.astro`, use the site's wordmark and design, and in `renderer.ts`, its font and its gray (`$grayColor` in the theme).
5. In the base layout, default `image` to the generated one as the template's `Base.astro` does, with the type, size and alt text tags.
6. Set `prerenderEnvironment: 'node'` on the Cloudflare adapter, and make sure `astro/container`, `sharp`, `fs` and `crypto` are in `vite.ssr.external`. Remove `rawFonts` from the Vite plugins if nothing else imports `.woff` files.
7. Add the "Open Graph images" entry to DESIGN.md if the site has one.

## Adapting it

- **The site already passes an `image` on some pages** (a post's cover photo, say): keep passing it. The generated image is only the default.
- **The site's font isn't on Fontsource:** point `font()` in `renderer.ts` at the site's own `.woff`, `.ttf` or `.otf` files.
- **No `lib` submodule:** copy `lib/og-image/` and `lib/cache/` from the template into the site's helpers, along with what they import (`satori`, `satori-html`, `sharp`).
- **No `assets-cache` pruning:** the cache still works, but images of deleted pages pile up. Apply `0014-prune-assets-cache`, or clear the folder now and then.
- **Another adapter, or none:** leave out `prerenderEnvironment`. Static builds already prerender in Node.
- **Server-rendered pages** can't be listed in `ogImagePages()`, since its images are built ahead of time. Pass them an `image`, or leave them on the home page's.
- **Applying the patch:** `Base.astro` and `astro.config.mjs` conflict wherever the site has changed their head tags or adapter options. Keep the site's lines and add the template's.

## Check

`pnpm check`, `pnpm test` and `pnpm build` pass. `dist/client/og-images/home.png` (or `dist/og-images/home.png` without the Cloudflare adapter) is a 1200×630 image showing the site's name and description in its colors and font. Each page in `ogImagePages()` has its own image. The built home page has `og:image` with the production URL of `/og-images/home.png`, `og:image:width` 1200 and `og:image:height` 630, and the 404 page has no `og:image`. A second `pnpm build` renders no images again: it adds no files to `assets-cache/og-images`. In `astro dev`, `/og-images/home.png` shows the image.

## AGENTS.md

In the section on page metadata, change "for pages with a preview image, `image` and `imageAlt`" to "`image` and `imageAlt` for a page with its own preview image (otherwise it gets a generated one: see below)", and add a section after it:

```markdown
## Open Graph Images

Every page that isn't `noindex` gets a generated 1200×630 link preview image, unless it passes its own `image`. `src/pages/og-images/[...page].png.ts` renders one at build time for each page in `ogImagePages()` (`src/pages/og-images/_og-utils/pages.ts`), at `ogImagePath()` from `src/utils/ogImagePath.ts` (`/og-images/home.png`, `/og-images/posts/hello.png`), and other pages use the home page's. To give pages their own, add them to `ogImagePages()`, mapping a content collection's entries to their paths, titles and descriptions.

- **Design:** `_og-utils/OgImage.astro`, rendered to PNG by Satori with `lib/og-image/OgImageRenderer.ts`. Satori supports only some CSS (every element is a flexbox, no custom properties), so `_og-utils/renderer.ts` passes in the theme's colors and the site's name. It reads Figtree from Fontsource's static `.woff` files, since Satori can't read `.woff2`. Open `/og-images/home.png` in `astro dev` to see a change.
- **Cache:** images are cached in `assets-cache/og-images`, keyed on their text, the template's source, the site's name and its colors, so changing any of them renders them again.
- **Node at build time:** rendering needs `sharp` and `fs`, so `astro.config.mjs` sets the Cloudflare adapter's `prerenderEnvironment: 'node'`. Prerendered routes can use Node; server-rendered routes still run in workerd.
```

If AGENTS.md describes the Vite configuration as loading raw fonts for OG images, drop that.
