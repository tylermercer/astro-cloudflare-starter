# Design

How the site looks, and why. Coding agents read this before changing the design (see AGENTS.md), so keep it current. The tokens it names are in `src/styles/theme.scss`.

The template's look follows the visual language its sibling sites share (Innerhelm, the personal website and the Mercer family recipes site): square, flat and typographic. A site made from the template can go its own way; when it does, rewrite this file to match.

## Principles

1. **Corners are square.** Buttons, inputs, cards, code blocks and icons have no rounding. A corner is rounded only when the object itself is round, such as an avatar or a dot. There are no radius tokens.
2. **Surfaces are flat.** No shadows, gradients or blur. Structure comes from spacing, tinted fills and rules: 1px hairlines for dividers and borders, 2px accent rules for emphasis.
3. **Print, not app.** Buttons look like printed labels, not pills, and there is no decorative motion. Pages print cleanly.
4. **One accent.** The brand color marks what's actionable and what's emphasized. It never fills large areas.

## Color

- **Accent:** `$themeColor` in `theme.scss` generates the 12-step `--primary-*` scale (Radix's algorithm), in light and dark themes. Use step 9 for solid fills (buttons, accent rules, list markers), 11 for links and accent text, 12 for headings, and 2–3 for tinted backgrounds.
- **Neutrals:** the `--gray-*` scale. The page background is `--gray-1`, surfaces such as cards and code blocks `--gray-2`, text `--gray-12`, secondary text `--gray-11` (`u-muted`), and hairlines `--gray-a6`.
- **Headings** are tinted with the brand hue (`--primary-12`), not pure black or white.
- **Themes:** light and dark follow the system, and the header's toggle overrides it (`data-theme` on `<html>`). Never hard-code a color that doesn't come from a scale.

## Type

- **Font:** Figtree, for headings and body. Code uses the system monospace stack.
- **Sizes:** the fluid Utopia scale (`--step--2` to `--step-5`), each with a matching line height (`--lh-*`). Headings are bold, tightly tracked and balanced; paragraphs wrap with `text-wrap: pretty`.
- **Links** are underlined, in `--primary-11`, darkening to `--primary-12` on hover.
- **Labels and eyebrows:** small, bold, uppercase with wide tracking, in `--primary-11`.

## Space and layout

- **Space:** the fluid Utopia space scale (`--space-3xs` to `--space-3xl`). Layout classes (`l-column`, `l-cluster`, `l-grid`, `l-sidebar`) take their gap from `--l-space`, set with `l-space-*`. `l-stack` has no gap: it puts its children in one grid cell, on top of each other, the last on top.
- **Width:** content sits in `u-guttered-lg` (90ch); prose stays within about 60ch (`u-guttered`).

## Components

- **Header:** sticky, solid `--gray-1`, with a hairline below; the wordmark (star and site name) on the left and the theme toggle on the right.
- **Buttons:** `<button>` or `<a role="button">`. Primary: a solid, square block of `--primary-9` with bold text, darkening on hover. Secondary (`data-variant="secondary"`): transparent with a 1px `--primary-11` border and text. Disabled: 70% opacity.
- **Text fields:** square, with a 1px `--gray-a7` border on `--gray-1`, a 2px `--primary-9` outline on focus, and a `--danger` border once the reader has left the field invalid (`:user-invalid`). Labels are bold and sit above their field. An error message sits under its field, in `--danger` at `--step--1`, and starts with what to do.
- **Forms:** a single column (`l-column`), with the submit button below the fields, labeled with what it does ("Email me a sign-in link", "Save name"). Progress and results go in a `role="status"` line under the button.
- **Destructive actions** (such as deleting an account): behind a `<details>` with a `--danger` summary under a hairline, and a button filled with `--danger`.
- **Cards** (`u-card`): a `--gray-2` fill under a 2px `--primary-9` rule.
- **Blockquotes:** a 2px `--primary-9` rule on the left and a `--primary-2` fill.
- **Lists:** square bullets, with markers in `--primary-9`.
- **Code:** inline code on a `--gray-a3` fill; blocks on `--gray-2` with a hairline border.
- **Icon:** a white four-pointed star on a square of the accent color (`public/favicon.svg`).
- **Open Graph images** (`src/pages/og-images/_og-utils/OgImage.astro`): 1200×630, in the light theme, since an image can't follow the reader's. A 16px `--primary-9` rule along the top, the wordmark at the top left, and the page's title (bold, `--primary-12`, balanced, smaller the longer it is) and description (`--gray-11`, at most two lines) at the bottom. The home page's shows a large star instead of the wordmark, since its title is the site's name.
- **Print:** backgrounds and buttons are dropped, text is black, and headings stay with what follows them.
