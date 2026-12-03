---
id: 0001-metric-matched-font-fallbacks
title: Size local fallback fonts to match web fonts with Fontaine
added: 2026-12-03
requires: []
assumes: [astro]
opt-in: false
---

## What and why

While a web font loads, the browser shows text in a local fallback font, and when the web font arrives the text reflows, because the two fonts have different widths and line heights. [Fontaine](https://github.com/unjs/fontaine) reads each web font's metrics at build time and generates a `"<family> fallback"` face: a local font (Arial, Liberation Sans, Noto Sans and so on) with `size-adjust` and ascent and descent overrides that make it take up the same space. Text then doesn't shift when the web font loads.

## Already has it?

`fontaine` is in `package.json` and `FontaineTransform.vite(...)` is in the Vite plugins in `astro.config`; or the site defines its own `@font-face` rules with `size-adjust` for its fonts. If the site loads no web fonts (no `@fontsource` packages, no `@font-face` rules for files it serves), it has nothing to gain: tell the person and record the recipe `declined`.

## Reference files

- `astro.config.mjs`: `FontaineTransform.vite(...)` in `vite.plugins`, and the comment above it
- `src/styles/theme.scss`: `--font-body` and `--font-heading`, which name each fallback right after its web font
- `src/layouts/Base.astro`: imports the Fontsource package

## Steps

1. `pnpm add -D fontaine`.
2. Add `FontaineTransform.vite({ fallbacks: {} })` to `vite.plugins` in `astro.config`, with the template's comment. It needs the options object, even if empty.
3. In every font stack that names a web font, add `'<family> fallback'` right after it, e.g. `'Figtree Variable', 'Figtree Variable fallback', system-ui, sans-serif`. Fontaine rewrites `font-family` declarations itself, but not stacks kept in custom properties, which is where this template and most sites keep them.
4. For each serif or monospace web font, list suitable local fonts under `fallbacks`, since Fontaine otherwise picks sans-serif ones: `fallbacks: { 'EB Garamond Variable': ['Times New Roman', 'Georgia', 'Noto Serif', 'Liberation Serif'] }`.

## Adapting it

- **Fonts in `public/`** referenced by absolute URLs (`url(/fonts/x.woff2)`): Fontaine has to find the file to measure it. Pass `resolvePath: (id) => new URL(`./public${id}`, import.meta.url)`.
- **Fontsource fonts with several subsets** get one set of fallbacks per subset, and the sets for subsets without basic Latin letters (such as latin-ext) come out about 40% too big. Fontsource declares the latin subset last, so its correct set wins. The check below catches it if a font doesn't follow that order; if one doesn't, import only the subsets the site needs.
- **Fonts loaded from a CDN** (Google Fonts `<link>`) aren't processed by Vite, so Fontaine can't see them. Self-host them with Fontsource first, or leave the recipe `declined`.

## Check

`pnpm build`, then the built CSS in `dist/` has `@font-face` rules for `"<family> fallback"` with `size-adjust`. In a browser on the built or dev site, after `await document.fonts.load('16px "<family>"')`, the same line of text set in `"<family>"` and in `"<family> fallback"` is within a few percent of the same width.

## AGENTS.md

Add to the section on styles, or a "Known Gotchas" list:

```markdown
- **Fonts**: web fonts are imported with Fontsource in `src/layouts/Base.astro`, and Fontaine (`astro.config.mjs`) generates a size-matched `"<family> fallback"` face for each, so text doesn't shift as fonts load. A font stack kept in a custom property must name the fallback right after the font, e.g. `'Figtree Variable', 'Figtree Variable fallback', system-ui, sans-serif`. For a serif or monospace font, list local fallbacks for it under Fontaine's `fallbacks` option.
```
