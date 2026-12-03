---
id: 0021-pwa-icons-manifest
title: Generate the favicons, app icons and web app manifest from one SVG
added: 2026-12-03
requires: []
assumes: [astro]
opt-in: false
---

## What and why

Browsers and phones want the site's icon in several forms: an SVG favicon, a `favicon.ico` for older browsers and feed readers, an Apple touch icon for iOS home screens, and PNG icons (including a "maskable" one that Android crops to its own shape) listed in a web app manifest, which also lets the site be installed as an app. This recipe generates all of them from `public/favicon.svg` with `@vite-pwa/assets-generator`, and builds the manifest from the site's name, description and `THEME_COLOR` in `src/site.ts`.

The template's own favicon (which used to be Astro's logo) is now a white star on a square of the theme color, like the header's wordmark.

## Already has it?

`public/` has `favicon.ico`, an Apple touch icon, 192 and 512px PNG icons and a maskable icon; the site serves a manifest listing them; the layout links the favicons, the touch icon and the manifest.

## Reference files

- `pwa-assets.config.ts`: the generator's config, with the paddings
- `package.json`: `@vite-pwa/assets-generator` (dev dependency) and the `generate-pwa-assets` script
- `public/favicon.svg` and the generated icons next to it
- `src/utils/webManifest.ts` and its test; `src/pages/site.webmanifest.ts`
- `src/site.ts`: `THEME_COLOR`
- `src/layouts/Base.astro`: the icon and manifest links

## Steps

1. Make sure the site has a `public/favicon.svg` that's its real icon (not Astro's logo). If not, ask the person for one.
2. `pnpm add -D @vite-pwa/assets-generator`, add the `generate-pwa-assets` script, and copy `pwa-assets.config.ts`.
3. Add `THEME_COLOR` to the site's constants: the color that fills behind the icon (usually the brand color, or the SVG's background).
4. Run `pnpm generate-pwa-assets` and look at the PNGs it writes. The maskable icon's artwork should sit well inside the middle two thirds; adjust `maskable.padding` (see below) and regenerate until it does.
5. Copy `webManifest.ts`, its test and the endpoint. Set `backgroundColor` to the site's light page background.
6. Replace the layout's icon links with the template's, and delete old icons and manifests from `public/` that the new ones replace.
7. If the old icons had other URLs (such as `/android-chrome-192x192.png` or `/apple-touch-icon.png`), redirect them to the new ones in `public/_redirects` (`/apple-touch-icon.png /apple-touch-icon-180x180.png 301`), since devices and feed readers remember them.

## Adapting it

- **Padding:** the template's star has its own margin, so the maskable icon uses `padding: 0.25`. If the SVG's artwork fills its square (initials, a logo edge to edge), use about `0.45`, as the personal website does. Transparent and Apple icons use `padding: 0`, so an SVG that fills its square stays edge to edge.
- **The SVG has a transparent background:** the transparent icons keep it; the maskable and Apple icons are filled with `THEME_COLOR`, so pick a color the artwork shows up on.
- **The site has a static `public/site.webmanifest` or `manifest.webmanifest`:** replace it with the endpoint (they can't both exist at the same path), carrying over fields the template doesn't set.
- **A service worker caches the icons or manifest** (`0024-service-worker-offline`): list the new file names there.

## Check

`pnpm check` and `pnpm test` pass. After `pnpm build`, `dist/client/` has the icons and `site.webmanifest` with the site's name and the icons. In Chrome's DevTools, Application > Manifest shows the icons with no errors, and the browser tab shows the favicon.

## AGENTS.md

Add a section:

```markdown
## PWA Icons (pwa-assets.config.ts)

`favicon.ico`, the web app manifest's icons (`pwa-*.png`, `maskable-icon-512x512.png`) and `apple-touch-icon-180x180.png` in `public/` are generated from `public/favicon.svg` by `@vite-pwa/assets-generator`. After changing the SVG, run `pnpm generate-pwa-assets` and commit the results. The manifest is `src/pages/site.webmanifest.ts`, built from `src/site.ts`; `THEME_COLOR` there colors it and the icons' backgrounds.
```

and mention `THEME_COLOR` wherever AGENTS.md lists the site's constants.
