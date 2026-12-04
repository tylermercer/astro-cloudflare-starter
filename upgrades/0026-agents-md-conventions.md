---
id: 0026-agents-md-conventions
title: Add code, git and CSS conventions to AGENTS.md, and a DESIGN.md
added: 2026-12-03
requires: []
assumes: []
opt-in: false
---

## What and why

Conventions the sibling sites' AGENTS.md files share, so a coding agent writes code that fits the site without being told each time:

- a map of the codebase's folders;
- TypeScript rules: `undefined` rather than `null`, and no `any`;
- a git rule: rebase, never merge commits;
- CSS rules: no `!important`, and a pointer to how the CSS is organized.

It also adds a `DESIGN.md` describing the site's look (character, color, type, space, components), which AGENTS.md tells agents to read before changing the design and to keep current. Without one, agents restyle each page in isolation and the design drifts.

## Already has it?

AGENTS.md (or CLAUDE.md) has a codebase overview and these conventions, and the site has a design document that AGENTS.md points to.

## Reference files

- AGENTS.md: "Codebase Overview & Directories", "TypeScript and Code Conventions" and "Git" at the top, and the last two bullets of "Styles and Fonts"
- `DESIGN.md`: the template's own design, as an example of the shape

## Steps

1. Add the sections below to AGENTS.md, near the top. Adjust the folder list to the site's real folders (content folders, `functions/`, and so on), and drop `lib/` if it has no submodule.
2. Before adding the TypeScript rules, search the site for `null` and `any`. If it uses them widely, ask the person whether to adopt the rules (for new code) or leave them out.
3. Write the site's `DESIGN.md` from its styles and pages, following the template's headings: Character, Color, Type, Space and layout, Components. Describe what's there, not what the template has; keep it short, and ask the person about the character if it isn't clear.

## Adapting it

- **The site has its own design document** (such as `design.md` or a design-principles doc): point AGENTS.md at it instead of writing another.
- **The site already uses `null` or `!important` widely:** if the person wants the rules anyway, word them for new code, for example "**Use `undefined` instead of `null`** in new code…" and "**Avoid `!important`** in new rules; existing ones can stay until that code is next changed". Don't rewrite the existing uses unless asked.
- **The site's CSS isn't organized in layers:** leave out the organization bullet, keep the `!important` one.
- **The person merges branches on purpose:** leave out the git rule.

## Check

AGENTS.md has the sections, its folder list matches the site's folders (`ls`), and `DESIGN.md` names tokens that exist in the site's styles.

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
