---
id: 0014-prune-assets-cache
title: Prune build cache entries no build has used in 30 days
added: 2026-12-03
requires: [0004-lib-submodule-update, 0010-production-workflow, 0011-pr-deploy-workflow]
assumes: [lib-submodule, github-actions, pnpm]
opt-in: false
---

## What and why

Sites cache expensive build outputs, such as rendered OG images, in a folder that CI saves and restores between runs. Each run saves everything it restored plus anything new, so entries for deleted or renamed pages stay in the cache forever and it keeps growing. The caches in `lib/cache` (since `0004-lib-submodule-update`) mark an entry as used whenever a build reads it; `pnpm prune-assets-cache` deletes entries unused for 30 days, and both workflows run it after a successful build, before the cache is saved.

The template's cache folder is `assets-cache/` (previously `.cache/`), the same name the sibling sites use, so scripts such as `0025-worktree-script` work unchanged.

## Already has it?

A script that deletes old entries from the site's build cache folder, run by CI after the build.

## Reference files

- `scripts/prune-assets-cache.ts`, `scripts/pruneAssetsCacheArgs.ts` and its test
- `package.json`: the `prune-assets-cache` script and the `tsx` dev dependency
- `.github/workflows/prod.yml`, `.github/workflows/pr-deploy.yml`: the cache path and the prune line after `pnpm build`
- `.gitignore`: `assets-cache/`

## Steps

1. Find the site's cache folder: the `basePath` passed to `StringCache`/`BufferCache` (or `FileSystemStringCache`) in its OG image or LQIP code, and the folder in its workflows' "Cache assets" step. If it has none (no file system caches), record the recipe `declined`: there's nothing to prune.
2. Copy the scripts and the test, and set `CACHE_DIR` to the site's folder. `pnpm add -D tsx`.
3. Add the `prune-assets-cache` script to `package.json`.
4. In each workflow that builds and saves the cache, run `pnpm prune-assets-cache || echo "::warning::Pruning assets-cache failed"` right after `pnpm build`, in the same step.

## Adapting it

- **The cache folder is `.cache/` or another name:** either keep it (set `CACHE_DIR`, and use the name in later recipes) or rename it to `assets-cache/` in the code, workflows and `.gitignore`. Renaming loses the CI cache once, so the next build regenerates everything; say so. The template renamed it.
- **The site's own cache code doesn't use `lib/cache`:** entries aren't marked as used, so pruning would delete live entries after 30 days. Don't apply the recipe; record it `declined` and say why.
- **`vitest.config.ts` sets `test.include`** without `scripts/`: add `scripts/**`, so the args test runs.
- **Builds that use only part of the cache** (agent builds, drafts previews) mark only some entries. Pruning after them is still safe as long as a full build (such as production) runs at least every 30 days.

## Check

`pnpm test` passes. Make an old and a new entry, and check that only the old one goes:

```bash
mkdir -p assets-cache/test && echo old > assets-cache/test/old.cache && touch -d '40 days ago' assets-cache/test/old.cache && echo new > assets-cache/test/new.cache
pnpm prune-assets-cache --dry-run   # Would remove 1 ...; kept 1.
pnpm prune-assets-cache && ls assets-cache/test   # new.cache
rm -rf assets-cache/test
```

## AGENTS.md

Add to the "CI and Deploys" section:

```markdown
Build caches (such as rendered OG images) go in `assets-cache/`, which CI saves between runs. The caches in `lib/cache` mark an entry as used whenever a build reads it, and after each build CI runs `pnpm prune-assets-cache`, which deletes entries no build has used in 30 days. Locally, run it only right after a full `pnpm build`.
```
