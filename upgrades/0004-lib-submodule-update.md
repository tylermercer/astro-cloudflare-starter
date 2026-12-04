---
id: 0004-lib-submodule-update
title: Update the lib submodule and have it follow main
added: 2026-12-03
requires: []
assumes: [lib-submodule]
opt-in: false
---

## What and why

`lib` is a git submodule of shared utilities ([tylermercer/utils](https://github.com/tylermercer/utils)): OG image rendering, file system caches, Markdown and Vite plugins. This recipe brings it up to the commit the template uses, which adds:

- **Cache usage tracking and pruning** (`lib/cache/pruneFileSystemCache.ts`): the caches record when each entry was last read, so CI can delete entries no build has used in a while. `0014-prune-assets-cache` uses it.
- **HTML character references decoded in OG image text** (`lib/og-image/decodeHtmlEntities.ts`), so titles with `&amp;` or `&#8217;` render as `&` and `’`.

It also sets `branch = main` for the submodule in `.gitmodules`, so `git submodule update --remote lib` brings in the latest `main`.

## Already has it?

`git -C lib merge-base --is-ancestor 1afdc83 HEAD` succeeds (the site's `lib` includes that commit), and `.gitmodules` has `branch = main` under `[submodule "lib"]`. If the site has no `lib` submodule, it has nothing to update: record the recipe `declined`.

## Reference files

- `.gitmodules`: the `branch = main` line
- The `lib` commit the template points at: `git -C <template> ls-tree HEAD lib`

## Steps

1. `git -C lib fetch origin`, then check out the commit the template points at (`git -C lib checkout <commit>`), or `origin/main` if the person wants the latest.
2. `git config -f .gitmodules submodule.lib.branch main`.
3. If `tsconfig.json` includes every file (`"include": ["**/*"]` or similar) and the site type checks (`astro check`, `tsc`), add `lib` to its `exclude`. Otherwise the site's checker reads `lib`'s code, whose tests and optional modules need types the site doesn't have, and fails. (`0007-type-checking` adds the same exclude for sites that don't type check yet.)
4. Stage `lib`, `.gitmodules` and any `tsconfig.json` change.

## Adapting it

- **The site's `lib` has local commits** that aren't on `origin/main` (`git -C lib log origin/main..HEAD`): stop and ask the person. They may need pushing to the utils repo first, or the site may depend on a fork.
- **The site uses a `lib` file whose API changed:** `StringCache` and `BufferCache` gained usage tracking but kept their constructors and methods, so existing callers work unchanged. Run the check to be sure.
- **`lib` tests may now run with the site's tests:** Vitest's default `include` finds `lib/**/*.test.ts` (a site whose `test.include` lists only its own folders, such as `src/**`, doesn't run them). If they run and fail in the site's test environment, add `'lib/**'` to `test.exclude` in `vitest.config.ts` (keeping Vitest's default excludes, e.g. `[...configDefaults.exclude, 'lib/**']`).

## Check

`pnpm test` and `pnpm build` pass.

## AGENTS.md

Nothing, unless the site's AGENTS.md describes `lib`; if so, mention that `lib` follows `main` and is updated with `git submodule update --remote lib`.
