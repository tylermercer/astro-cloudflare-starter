---
id: 0026-agents-md-conventions
title: Add code, git and CSS conventions to AGENTS.md, and a DESIGN.md
added: 2026-12-03
requires: []
assumes: []
opt-in: false
revision: 2
---

## What and why

Conventions the sibling sites' AGENTS.md files share, so a coding agent writes code that fits the site without being told each time:

- a map of the codebase's folders;
- TypeScript rules: `undefined` rather than `null`, and no `any`;
- a git rule: rebase, never merge commits;
- CSS rules: no `!important`, and a pointer to how the CSS is organized.

It also adds a `DESIGN.md` describing the site's look (character, color, type, space, components), which AGENTS.md tells agents to read before changing the design and to keep current. Without one, agents restyle each page in isolation and the design drifts.

And it fixes a layout class that sites copied from the template with a bug: `l-stack` puts its children in one grid cell, on top of each other, but the template had it as a column.

## Already has it?

AGENTS.md (or CLAUDE.md) has a codebase overview and these conventions, and the site has a design document that AGENTS.md points to. Its `.l-stack`, if it has one, layers its children: see **Revision 2**, which says what to do about it before applying the patch. If the site has the rest, but its `.l-stack` is a column that came from the template, record the recipe at `"revision": 1`, not the current one, so the upgrade brings it to revision 2.

## Reference files

- AGENTS.md: "Codebase Overview & Directories", "TypeScript and Code Conventions" and "Git" at the top, and the last two bullets of "Styles and Fonts"
- `DESIGN.md`: the template's own design, as an example of the shape
- `src/styles/layouts.scss`: `.l-stack` and `.l-column`

## Steps

Don't apply the revision 2 patch before step 4.

1. Add the sections below to AGENTS.md, near the top. Adjust the folder list to the site's real folders (content folders, `functions/`, and so on), and drop `lib/` if it has no submodule.
2. Before adding the TypeScript rules, search the site for `null` and `any`. If it uses them widely, ask the person whether to adopt the rules (for new code) or leave them out.
3. Write the site's `DESIGN.md` from its styles and pages, following the template's headings: Character, Color, Type, Space and layout, Components. Describe what's there, not what the template has; keep it short, and ask the person about the character if it isn't clear.
4. Fix `l-stack` as **Revision 2** says. Its patch is only for a site whose `.l-stack` is a flex column, so check that before applying it.

## Adapting it

- **The site has its own design document** (such as `design.md` or a design-principles doc): point AGENTS.md at it instead of writing another.
- **The site already uses `null` or `!important` widely:** if the person wants the rules anyway, word them for new code, for example "**Use `undefined` instead of `null`** in new code…" and "**Avoid `!important`** in new rules; existing ones can stay until that code is next changed". Don't rewrite the existing uses unless asked.
- **The site's CSS isn't organized in layers:** leave out the organization bullet, keep the `!important` one.
- **The person merges branches on purpose:** leave out the git rule.

## Check

AGENTS.md has the sections, its folder list matches the site's folders (`ls`), and `DESIGN.md` names tokens that exist in the site's styles. If `l-stack` needed fixing, the checks under **Revision 2** pass too.

## AGENTS.md

Add at the top, after the title:

```markdown
## Codebase Overview & Directories

- **`src/`**: the Astro site: `components/`, `layouts/`, `pages/`, `styles/`, `utils/`, and `integrations/` (Astro integrations used by `astro.config.mjs`). `src/site.ts` holds the site's name, description and color.
- **`lib/`**: **git submodule** of utilities shared with other sites (file system caches, Vite and Sass plugins, small helpers).
- **`scripts/`**: development and CI scripts, such as `worktree.sh` and `prune-assets-cache.ts`.
- **`tests/`**: the mocks Vitest uses for `astro:*` modules. Unit tests sit next to the code they test, as `*.test.ts`.
- **`design-docs/`**: designs and plans for features, written before building them.
- **`DESIGN.md`**: the site's visual design: its look, colors, type and components. Read it before changing how the site looks, and update it when the design changes.

## TypeScript and Code Conventions

- **Use `undefined` instead of `null`** for optional or missing values, in types, interfaces, schemas and helper functions.
- **No `any`**: explicit `any` and `as any` are disallowed. Use specific types, type-safe parsing, or `unknown` with narrowing.

## Git

- **Never create merge commits.** To bring a branch up to date with `main`, rebase it onto `main` (`git rebase origin/main`) and push with `git push --force-with-lease`. Don't use `git merge`, or `git pull` without `--rebase` or `--ff-only`.
```

and to the list of style rules:

```markdown
- **Avoid `!important`**: override a rule with one that comes later in the source order (or in a later layer) and has at least the same specificity.
- **Organization**: follow [How I organize my CSS](https://tylermercer.net/posts/software/how-i-organize-my-css/), which this setup is based on.
```

## Revisions

### Revision 2 (2026-12-28)

Fixes a bug in the template's styles. `l-stack` is meant to be a one-cell grid whose children all share the cell, on top of each other in source order, as if literally stacked: a caption over a photo, or a count over an icon. The template had it as a flex column from February 2026, and sites made from it since then copied that. The column is now `l-column`, with the same styles, so no page looks different.

First look at `.l-stack` in the site's layout styles (`src/styles/layouts.scss`), before applying the patch:

- **It lays its children out in a column** (the template's is a flex column): the site has the bug. Follow the steps below. But if the class didn't come from the template, it isn't a bug, since other systems call a column a stack: leave it, and don't apply the patch.
- **Its children share a grid area:** it already layers them. Don't apply the patch, and don't rename any `l-stack`. If `.l-stack` itself has no `display: grid` (as in Innerhelm, where each use sets it), add `display: grid` and `grid-template: 1fr / 1fr`, add `isolation: isolate` to the children's rule, and check any pages that use the class. Leave a rule that centers the children (as in daily-notes) alone, since its pages rely on it. If the site has no class for a column, add the template's `.l-column`, since later recipes' markup uses it, with a gap from the site's own spacing if there's no `--space-m`.
- **There's no `.l-stack`:** don't apply the patch. If the site has other `l-` classes, add `.l-stack` from the template, and `.l-column` if it has no column class of its own. Otherwise there's nothing to do.

To fix the bug, do these in order: once `.l-stack` is a grid, any column still using the name piles its children on top of each other. If the site is also getting `0032-format-on-commit`, do this after its step 9, since the patch starts from formatted files. In an unformatted site, `layouts.scss` conflicts: take the site's side, and make the change by hand.

1. Build the site and copy its `dist/` somewhere outside the repo, to compare with afterwards.
2. Apply `0026-agents-md-conventions.r2`, or by hand: in `layouts.scss`, rename the flex column `.l-stack` to `.l-column`, keeping any changes the site made to it, and add the template's `.l-stack`. If the site already has an `l-column` or another name for a column, use that.
3. Rename every other use, since the patch covers only the template's own pages. `git grep -nw 'l-stack'`, from the repo's root, finds them, including in anything outside `src/` that loads the site's styles, such as a browser extension: in `class` and `class:list`, in strings in scripts that build elements (such as `className: 'l-stack l-space-s'`), and in selectors in component styles. If you replace in bulk, leave out `layouts.scss`: its new `.l-stack` rules would become `.l-column` too, and pile up every column. If some markup was copied from a site where `l-stack` layers its children, leave that as `l-stack`.
4. Update docs that name the class as a column, such as `DESIGN.md` and AGENTS.md.

Then check:

- `layouts.scss` has `.l-stack` (`display: grid`), a rule giving `.l-stack > *` one grid area, and one `.l-column` (`display: flex`).
- `git grep -nw 'l-stack'` lists only those styles, any markup that should layer its children, and text that names the class, such as on the template's home page or in `design-docs/`. Leave that text as it is. So does `grep -rnw 'l-stack' dist --include='*.html'` after a build. Don't skip these: a column that was missed looks unchanged in the comparison below.
- The type check, tests and build pass. Compared with the copy of `dist/`, the built HTML is the same apart from `l-stack` becoming `l-column` and the stylesheets' hashed names (or their inlined CSS). Server-rendered pages, such as the account pages, aren't in it: open those, anything a script shows, such as a dialog or menu, and anything built separately, such as an extension.
