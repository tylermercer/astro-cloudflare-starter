---
id: 0018-theme-color-meta
title: Match the browser's toolbar color to the page, in both themes
added: 2026-12-03
requires: []
assumes: [astro]
opt-in: false
---

## What and why

`<meta name="theme-color">` colors the browser's toolbar and status bar on mobile, and the title bar of an installed web app. Set to one fixed color, it clashes with whichever theme it wasn't chosen for. This recipe sets it from the page's background color as the stylesheet resolves it (`--gray-1`), and updates it whenever the theme changes, whether by the theme toggle or the system setting. Reading the color from the page means the colors aren't repeated anywhere, so it can't drift from `src/styles/theme.scss`.

## Already has it?

The site sets `theme-color` and updates it when the theme changes (or has light and dark tags with `media="(prefers-color-scheme: …)"` and no theme toggle).

## Reference files

- `src/utils/syncThemeColorMeta.ts` and its test
- `src/layouts/Base.astro`: the calls in the bundled `<script>` at the end
- `src/components/ThemeToggle.astro`: the call at the end of `applyTheme`

## Steps

1. Copy `syncThemeColorMeta.ts` and its test. If the site's page background isn't `--gray-1`, set `THEME_COLOR_PROPERTY` to the custom property it uses (or the header's, if the header is a different color and touches the top of the screen).
2. In the base layout's bundled script, call `syncThemeColorMeta()` and listen for `prefers-color-scheme` changes, as the template does.
3. If the site has a theme toggle, call `syncThemeColorMeta()` right after it applies a theme.
4. Remove any fixed `<meta name="theme-color" content="...">` from the layout. (Keep `theme_color` in `site.webmanifest`: that's for the splash screen of an installed app.)

## Adapting it

- **The background isn't in a custom property:** add one in the site's theme styles, or set `THEME_COLOR_PROPERTY` to a property that resolves to the same color.
- **The site has light and dark meta tags with `media` attributes:** replace them; the script keeps a single tag up to date, which also covers a toggle that overrides the system setting.
- **The toggle's script differs:** call `syncThemeColorMeta()` wherever it sets or clears `data-theme` (or the site's equivalent).

## Check

`pnpm check` and `pnpm test` pass. In the browser on the dev server, `document.querySelector('meta[name="theme-color"]').content` equals the page's background color (compare `getComputedStyle(document.body).backgroundColor`), and still does after clicking the theme toggle and after switching the system between light and dark (DevTools > Rendering > "Emulate CSS prefers-color-scheme").

## AGENTS.md

Nothing: the code's comments explain it.
