---
id: 0027-og-images
title: Generate an Open Graph image for each page
added: 2026-12-03
requires: [0014-prune-assets-cache, 0017-page-metadata]
assumes: [astro]
opt-in: false
revision: 2
---

## What and why

Links to the site get a large preview image in chat apps and social media, instead of a bare title. Each image is 1200×630 and shows the page's title and description under the site's wordmark, in the site's colors and font. An image can't follow the reader's theme, so it uses one: the template's light theme, since light is its main one. A dark-first site should use its dark theme. It's rendered at build time, so nothing runs per request.

- `src/pages/og-images/[...page].png.ts` renders an image for each page in `ogImagePages()`, with `lib/og-image/OgImageRenderer.ts` (Satori to SVG, then sharp to PNG).
- `Base.astro` links each page's image when it doesn't pass its own `image`. Pages not listed in `ogImagePages()` use the home page's, and `noindex` pages get none. It also writes the image's type and size, and alt text from the image's own title and description.
- Images are cached in `assets-cache/og-images`, so a build only renders the images whose text has changed. The cache key includes the template's source, the site's name and its colors, so a design change renders them all again. CI's cache pruning (`0014-prune-assets-cache`) clears out images of deleted pages.
- Rendering needs Node (`sharp`, `fs`), and the Cloudflare adapter prerenders in workerd by default, so the adapter gets `prerenderEnvironment: 'node'`.
- The template no longer uses `lib/plugins/vite/rawFonts.js`, which fails under Astro 7's bundler because it uses `fs` without importing it. The renderer reads its fonts with `fs` instead.

## Already has it?

The built home page has an `og:image` pointing at an image the site generates. Sites that already generate OG images their own way (their own `og-images` routes, or an integration such as `astro-og-canvas`) count as `applied-differently`; at most, take the alt text and the `og:image:type`, `og:image:width` and `og:image:height` tags from the template's `Base.astro`.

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

1. Add `sharp: true` to `allowBuilds` in `pnpm-workspace.yaml` first, if it isn't there: pnpm 11 stops `pnpm add sharp` with `ERR_PNPM_IGNORED_BUILDS`, and writes a placeholder `sharp` entry there that a second `sharp` line would duplicate (if it already did, replace the placeholder with `true`). Then `pnpm add satori satori-html sharp @fontsource/figtree @radix-ui/colors colorjs.io bezier-easing`, at the versions in the template's `package.json`, leaving out any the site already has at those versions or later. Update `sharp` to at least 0.35.5 and `satori` to at least 0.33.5 if the site has older ones, which have known vulnerabilities. Other packages can keep an older `sharp` in the lockfile even then: run `pnpm why sharp`, and if it lists one below 0.35.5, follow step 3 of **Revision 2**. The last three are what `generateRadixColors` imports; a site that replaces the colors in `renderer.ts` (see **Adapting it**) doesn't need them. Use the static Fontsource package of the site's own font instead of `@fontsource/figtree`: Satori can't read the `.woff2` files of the variable packages. The patch's `package.json` usually conflicts as a whole, so add them with pnpm rather than resolving it.
2. Copy `src/utils/ogImagePath.ts` and its test, and the `src/pages/og-images/` folder.
3. In `ogImagePages()`, list the site's pages that should have their own image. Map each content collection's entries to their paths, titles and descriptions, as the comment there shows. List exactly the pages the site builds: apply the same filters as the route's `getStaticPaths` (drafts, feature flags), ideally by sharing that code, or production publishes images, with their titles, for pages that aren't out yet. Keep the `/` entry: pages not listed get the home page's image, and without it they get none.
4. In `OgImage.astro`, use the site's wordmark and design, and in `renderer.ts`, its gray and background (`$grayColor` and the light `$background` in the theme). For the site's own font, change three things together: the package and file names in `font()` and the `fonts` list in `renderer.ts` (with the weights the font has: the template uses 400 and 700), the `name` of each entry there, and `font-family` in `OgImage.astro`, which has to match that `name`.
5. In the base layout, default `image` to the generated one as the template's `Base.astro` does, with the type, size and alt text tags. If a layout or wrapper passes the same `image` to every page (a site-wide default), remove it, or the generated images are never used; keep images particular to a page, such as cover photos.
6. Set `prerenderEnvironment: 'node'` on the Cloudflare adapter, and make sure everything in the template's `vite.ssr.external` (`astro/container`, `crypto`, `fs`, `path`, `sharp` and `esbuild`, each also with `node:`) is in the site's. Remove `rawFonts` from the Vite plugins if nothing else imports `.woff` files.
7. Set the cache folder: `renderer.ts` writes to `./assets-cache/`. If the site kept another name under `0014-prune-assets-cache` (`CACHE_DIR`), use that. Make sure the folder is in `.gitignore`.
8. If the site has a DESIGN.md, add an "Open Graph images" entry describing the site's own image (the template's entry shows what to cover).

## Adapting it

- **The site already passes an `image` on some pages** (a post's cover photo, say): keep passing it. The generated image is only the default.
- **No `baseUrl` in `tsconfig.json`:** `renderer.ts` imports `lib/...` bare, which resolves only with the template's `"baseUrl": "."`. Make those imports relative (or use the site's alias for `lib`) rather than adding `baseUrl`.
- **The site's colors aren't Radix scales:** `renderer.ts` generates `OG_IMAGE_COLORS` from `THEME_COLOR` and `$grayColor` with `generateRadixColors`. Replace that whole block with the site's own values for the same roles (background, surface, border, secondary and primary text, accent), as hex: Satori can't read custom properties. Keep `OG_IMAGE_COLORS` going into the cache key, so a color change renders the images again.
- **A dark-first site:** in `renderer.ts`, set `appearance: 'dark'` and the theme's dark `$background` (or, without Radix scales, its dark colors), and say so in DESIGN.md.
- **The site's own design uses `background-size`:** Satori 0.33 applies `background-size: cover`, which old versions ignored, so a background image or pattern designed with an older version can come out enlarged. If it does, remove the declaration.
- **The site's own design has images sized with `width` and `height` attributes:** Satori 0.33 ignores those attributes on an `<img>` (as in `width="56"`), which old versions used. The build can fail with "SVG rendering failed", or pass with the image missing. Set the sizes in CSS, in pixels, instead.
- **Trailing slashes:** `Base.astro` finds a page's image by an exact match of `Astro.url.pathname` against the paths in `ogImagePages()`, so they need the same trailing slash (or none) as the built pages' URLs, which follow the site's `trailingSlash` and `build.format`. A mismatch doesn't fail: the page quietly gets the home page's image. The Check catches it.
- **Mixed text in the design:** Satori makes every element a flex box, so a run of italics or a link inside a sentence doesn't wrap with the text around it, and `line-clamp` may not add an ellipsis. Keep each text block to one style, or, if the design needs mixed styles, set the text word by word as separate elements; shorten long text in code (cut it at a word and add `…`) rather than relying on `line-clamp`.
- **The site's font isn't on Fontsource:** point `font()` in `renderer.ts` at the site's own `.woff`, `.ttf` or `.otf` files.
- **No `lib` submodule:** copy `lib/og-image/`, `lib/cache/` and `lib/plugins/sass/radix-ui-colors/generateRadixColors.ts` (unless the site replaces the colors) from the template into the site's helpers, along with anything else from `lib` they import, and point the imports in `renderer.ts` at them.
- **An older `lib` submodule:** `OgImageRenderer.ts` imports `./decodeHtmlEntities` and `BufferCache.ts` imports `markUsed`, which `lib` gained in `0004-lib-submodule-update`. If `lib/og-image/decodeHtmlEntities.ts` doesn't exist, apply that recipe first.
- **No `assets-cache` pruning:** the cache still works, but images of deleted pages pile up. Apply `0014-prune-assets-cache`, or clear the folder now and then. A site that declined 0014 can still apply this recipe: it's in `requires` for the cleanup, not because the images need it. If it declined 0014 for having no build cache, it has one now, so offer 0014 again.
- **Another adapter, or none:** leave out `prerenderEnvironment`. Static builds already prerender in Node.
- **PR previews:** `og:image` is built from `Astro.site`, so a preview links the production image. A page or image the PR adds shows no preview image until it's deployed to production. That's expected; don't change it as part of this recipe.
- **Server-rendered pages** can't be listed in `ogImagePages()`, since its images are built ahead of time. Pass them an `image`, or leave them on the home page's.
- **Applying the patch:** `Base.astro` and `astro.config.mjs` conflict wherever the site has changed their head tags or adapter options. Keep the site's lines and add the template's.

## Check

`pnpm check`, `pnpm test` and `pnpm build` pass. `pnpm why sharp` lists no version below 0.35.5, and `pnpm why satori` none below 0.33.5 (if one does, see step 3 of **Revision 2** for what to update). `dist/client/og-images/home.png` (or `dist/og-images/home.png` without the Cloudflare adapter) is a 1200×630 image showing the site's name and description in its colors and font. Each page in `ogImagePages()` has its own image, and its built page links it. `grep -rl 'og-images/home.png' dist --include=*.html` lists the pages using the home page's image: apart from the home page itself, if one of them is in `ogImagePages()`, its path doesn't match (see **Trailing slashes**). The built home page has `og:image` with the production URL of `/og-images/home.png`, `og:image:width` 1200 and `og:image:height` 630, and the 404 page has no `og:image`. Delete `assets-cache/og-images` (images rendered in `astro dev` while working on the design stay there), then `pnpm build`: the folder has one `og-full-*.cache` file (with the site's own `keySlug` in place of `og`) per page in `ogImagePages()` (none means the cache isn't writing), and `git status` doesn't list it. No image is built for a page the site doesn't build, such as a draft. A second `pnpm build` renders no images again: `ls assets-cache/og-images | wc -l` gives the same count before and after it. (Don't compare modification times: the cache touches every entry it reads, so they all change on each build.) In `astro dev`, `/og-images/home.png` shows the image.

## AGENTS.md

In the section on page metadata, change "for pages with a preview image, `image` and `imageAlt`" to "`image` and `imageAlt` for a page with its own preview image (otherwise it gets a generated one: see below)", and add a section after it:

```markdown
## Open Graph Images

Every page that isn't `noindex` gets a generated 1200×630 link preview image, unless it passes its own `image`. `src/pages/og-images/[...page].png.ts` renders one at build time for each page in `ogImagePages()` (`src/pages/og-images/_og-utils/pages.ts`), at `ogImagePath()` from `src/utils/ogImagePath.ts` (`/og-images/home.png`, `/og-images/posts/hello.png`), and other pages use the home page's. To give pages their own, add them to `ogImagePages()`, mapping a content collection's entries to their paths, titles and descriptions.

- **Design:** `_og-utils/OgImage.astro`, rendered to PNG by Satori with `lib/og-image/OgImageRenderer.ts`. Satori supports only some CSS (every element is a flexbox, no custom properties), so `_og-utils/renderer.ts` passes in the theme's colors and the site's name. It reads Figtree from Fontsource's static `.woff` files, since Satori can't read `.woff2`. Text doesn't flow across elements, so keep each text block to one style. Open `/og-images/home.png` in `astro dev` to see a change.
- **Cache:** images are cached in `assets-cache/og-images`, keyed on their text, the template's source, the site's name and its colors, so changing any of them renders them again.
- **Node at build time:** rendering needs `sharp` and `fs`, so `astro.config.mjs` sets the Cloudflare adapter's `prerenderEnvironment: 'node'`. Prerendered routes can use Node; server-rendered routes still run in workerd.
```

Where the site's font, cache folder, adapter or the renderer's location differ from the template's, name the site's in that text, and leave out the `prerenderEnvironment` sentence on a site without the Cloudflare adapter.

If AGENTS.md describes the Vite configuration as loading raw fonts for OG images, drop that.

## Revisions

### Revision 2 (2026-12-23)

Updates `sharp` from 0.33 to 0.35.5 or later, for vulnerabilities in the libvips, libheif and librsvg it bundles, and `satori` from 0.12 to 0.33.5 or later, for improper escaping in the SVG it generates. The template's images look the same apart from slight shifts in the text, and none of its code changed.

To catch up:

1. Before applying the patch (this entry's one exception to the README's order), run `pnpm build` and copy the generated images (`dist/client/og-images/`, or wherever the site's are built) somewhere outside the repo, to compare with. If the patch is already applied, undo it first (`git restore --staged --worktree package.json`): pnpm 11 installs the versions in `package.json` before it builds, so the copies would come from the new Satori.
2. Apply `0027-og-images.r2`, which changes only the two versions in `package.json`, and run `pnpm install`. If it conflicts, or the site has the recipe `applied-differently`, run `pnpm add sharp@^0.35.6 satori@^0.33.5` instead, leaving out one the site doesn't use or already has at a later version.
3. Run `pnpm why sharp`. If it lists a version below 0.35.5, see what brings it in:
   - `sharp-ico` (from `@vite-pwa/assets-generator`) accepts any version, so the lockfile keeps the old one: run `pnpm update --no-save sharp`.
   - `miniflare` (from `wrangler` and `@cloudflare/vite-plugin`) pins an exact version, and older versions of `astro` don't accept 0.35, so updating `sharp` doesn't move them: run `pnpm update --no-save wrangler @cloudflare/vite-plugin @astrojs/cloudflare astro`, leaving out any the site doesn't have. If an old one is still there, the site's range for that package is too old. Upgrade the package if the person agrees, or say in your report which package still brings in the old `sharp`.
4. Delete `assets-cache/og-images` (or the site's own cache of them), since the cache doesn't notice a new version of Satori, then run `pnpm build` and compare the images with the copies. If a background is enlarged, or an image is missing, or the build fails with "SVG rendering failed", see `background-size` and `width` and `height` under **Adapting it**.

Deleting the local cache doesn't touch CI's, whose images stay as they are until their text or the design changes. That's fine if the images look the same. If the new version changed how they look, make CI render them all again: change `keySlug` in `renderer.ts` (from `'og'` to `'og2'`, say), or whatever goes into the site's own cache key. Editing `OgImage.astro`, such as to remove a `background-size` declaration, does the same where its source is in the key, as in the template.

AGENTS.md doesn't change.
