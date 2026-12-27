---
id: 0032-format-on-commit
title: Format staged files with oxfmt in a pre-commit hook
added: 2026-12-26
requires: []
assumes: [pnpm]
opt-in: false
---

## What and why

Every commit's files are formatted the same way, without anyone remembering to run a formatter. A pre-commit hook runs [oxfmt](https://oxc.rs/docs/guide/usage/formatter) on the staged files and commits the result. In a partly staged file, it formats only what's staged and leaves the rest of the working copy alone. A file that oxfmt can't parse stops the commit; one of a type it doesn't format is committed as it is. That includes `.astro` files, which oxfmt formats only with its `astro` option on.

The hook is a file in the repo (`.githooks/pre-commit`), so it needs no hook manager. `pnpm install` turns it on through the `prepare` script, which sets `core.hooksPath` in the clone's git config. Git then ignores `.git/hooks/`, so the script names any hooks there that stop running. It does nothing in CI.

**The hook formats whole files.** This recipe doesn't format the site's existing files, so the first commit that changes one reformats all of it. A reformatted file also no longer matches the template's, so a later recipe's patch may conflict there.

## Already has it?

The site formats files when they're committed: look for a `pre-commit` file in `.githooks/`, `.husky/` or the folder `git config core.hooksPath` names, or for `lint-staged`, `lefthook` or `simple-git-hooks` in `package.json`. With another formatter or hook manager, record it `applied-differently`.

## Reference files

- `.githooks/pre-commit`: the hook, which runs `pre-commit.ts` with Node
- `scripts/git-hooks/pre-commit.ts`: formats the staged files
- `scripts/git-hooks/install.ts`: turns the hook on
- `scripts/git-hooks/git.ts`: runs git, for the other two
- `scripts/git-hooks/hooks.test.ts`: tests the hook and the installer in temporary repos
- `oxfmt.config.ts`: the files oxfmt leaves alone
- `package.json`: the `fmt`, `fmt:check`, `install-hooks` and `prepare` scripts

## Steps

1. Copy `.githooks/pre-commit`, `scripts/git-hooks/` and `oxfmt.config.ts`.
2. Change `ignorePatterns` in `oxfmt.config.ts` to the site's own build output, submodules, vendored folders and generated files. Files git ignores, and lockfiles, are already left out.
3. Add the four scripts to `package.json`. If the site has a `prepare` script, add `pnpm install-hooks` to it instead of replacing it.
4. If the site has hooks of its own (in `.git/hooks/`, or the folder `git config core.hooksPath` names), tell the person before going on: they stop running once this one is on. A hook they want to keep moves to `.githooks/`.
5. Install oxfmt, with `CI=1 pnpm add -D oxfmt@^0.82.0` (the template's version) so the hook isn't turned on yet.
6. Record the hook as executable with `git add .githooks && git update-index --chmod=+x .githooks/pre-commit`. In a clone where `core.fileMode` is `false`, git otherwise records it as not executable, and then skips it without failing.
7. Add the AGENTS.md section.
8. After committing, run `pnpm install-hooks`, and tell the person to run it once in each other clone: `pnpm install` skips `prepare` when dependencies are already up to date. Worktrees share their clone's setting.

The template's `scripts/init.ts` also changed, to commit a new site's setup without the hook. So did a test in `scripts/initSteps.test.ts`, to accept either kind of quote. Sites have already run `init.ts`, so if the patch leaves those files out or they conflict, skip those changes.

## Adapting it

- **Another formatter:** if the site uses Prettier or Biome, keep it, and run it from the hook in place of oxfmt, or skip the recipe. Two formatters would undo each other's changes.
- **A site style that differs from oxfmt's defaults** (such as tabs or single quotes): set it in `oxfmt.config.ts`, so files don't change style as they're edited.
- **`.astro` files:** to format them too, set `astro: true` in `oxfmt.config.ts` and add `@astrojs/compiler-rs` as a dev dependency, which oxfmt needs for them.
- **A build that installs dependencies before copying the rest of the site** (such as a Dockerfile): `prepare` fails without `scripts/git-hooks/`. Copy that folder first, or install with `--ignore-scripts` if no package needs its build script.
- **Formatting everything at once:** `pnpm fmt` does it, but only if the person asks for it. Make it a commit of its own. Every later template patch to a file it changes may then conflict.
- **A Node version before 22.18:** Node can't run the `.ts` scripts directly. Update Node, or run them with `tsx`.
- **`tsconfig.json` rejects the `.ts` imports:** set `allowImportingTsExtensions` (Astro's own configs do).
- **`test.include` in the Vitest config:** add `scripts/**`.

## Check

- `git ls-files -s .githooks` starts with `100755`.
- `pnpm test scripts/git-hooks` passes.
- With the hook on, `git config core.hooksPath` prints `.githooks`. On a throwaway branch, commit a `.ts` file containing `const a  =  1`: `git show HEAD:<file>` has `const a = 1;`. Delete the branch afterwards.

## AGENTS.md

Add this section, without the last bullet if the whole site has been formatted:

```markdown
## Git Hooks

A fresh `pnpm install` turns on the hooks in `.githooks/`: `scripts/git-hooks/install.ts` sets `core.hooksPath`, which replaces any hooks in `.git/hooks/`. If dependencies were already up to date, pnpm skips that step, so run `pnpm install-hooks` once in a checkout that doesn't have the hooks yet. They aren't installed in CI, and `git commit --no-verify` skips them for one commit. The hook scripts run directly in Node, so they import each other with `.ts` extensions and can't use import aliases.

- **Formatting:** the pre-commit hook runs [oxfmt](https://oxc.rs/docs/guide/usage/formatter) on the staged files and commits the result. In a partly staged file, only the staged part is formatted. `pnpm fmt` formats the whole project and `pnpm fmt:check` lists unformatted files. `oxfmt.config.ts` lists what's left out, and oxfmt skips `.astro` files unless its `astro` option is on.
- **Files that were never formatted:** the hook formats a file as a whole, so the first commit that changes one reformats all of it. CI doesn't check formatting.
```
