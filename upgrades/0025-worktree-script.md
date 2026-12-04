---
id: 0025-worktree-script
title: Set up git worktrees, for working on several branches at once
added: 2026-12-03
requires: []
assumes: [pnpm]
opt-in: false
---

## What and why

Coding agents (and people) often work on several branches at once in git worktrees. A fresh worktree can't build: it has no untracked env files, no `lib` submodule checkout, no `node_modules`, and no `assets-cache/`, so the first build regenerates every cached asset. `scripts/worktree.sh` (run as `pnpm worktree`) fixes all four:

- `pnpm worktree new <path> <branch> [<base>]` adds a worktree and sets it up.
- `pnpm worktree setup` sets up one made another way, such as by an agent tool.

Setup symlinks the main checkout's untracked `.env*` and `.dev.vars*` files (tracked ones come with the checkout), initializes `lib` borrowing objects from the main checkout's copy, runs `pnpm install --frozen-lockfile --prefer-offline`, and copies `assets-cache/` (a copy, so two builds can't corrupt a shared file). Running setup again is safe.

## Already has it?

The site has a script that sets up worktrees (look for `git worktree` in `scripts/` and `package.json`).

## Reference files

- `scripts/worktree.sh`
- `package.json`: `"worktree": "bash scripts/worktree.sh"`
- AGENTS.md: "Working in Git Worktrees"

## Steps

1. Copy `scripts/worktree.sh` and add the `worktree` script.
2. Adjust setup to the site: drop the `lib` step if the site has no `lib` submodule, and change `assets-cache` if the site's build cache has another name (`0014-prune-assets-cache` renames it to `assets-cache`). A site with no build cache needs no change: setup copies `assets-cache/` only if the main checkout has one.
3. Add the AGENTS.md section.

## Adapting it

- **Other untracked files a build needs** (local certificates, a `.npmrc` with a token): link them in the same loop, only when untracked.
- **The default branch isn't `main`:** change the default `<base>`.
- **pnpm 11 stops the install with `ERR_PNPM_IGNORED_BUILDS`** (for example for `@parcel/watcher`, which `sass` uses): it runs a package's build script only once `allowBuilds` in `pnpm-workspace.yaml` decides it, and setup's frozen install can't ask. Add the template's `allowBuilds` entries for the packages the site has, as `0015-upgrade-to-astro-7-4` does.
- **Windows without bash:** the script needs Git Bash or WSL.

## Check

`bash -n scripts/worktree.sh` reports nothing. Commit the script, since the test worktree is made from a commit and won't have it otherwise. Then try it: `pnpm worktree new ../<site>-wt-test wt-test HEAD` should end with "✓ ... is ready", and `pnpm build` should pass inside it. Clean up with `git worktree remove ../<site>-wt-test` and `git branch -D wt-test`.

## AGENTS.md

Add a section:

```markdown
## Working in Git Worktrees

A fresh worktree can't build without setup: it lacks the untracked `.env*` and `.dev.vars` files, the `lib` submodule and `node_modules`. It also starts without `assets-cache/`, so its first build regenerates every cached asset.

- **New worktree:** `pnpm worktree new <path> <branch> [<base>]` adds the worktree, creating `<branch>` from `<base>` (default `origin/main`) unless it exists, and then sets it up.
- **Worktree made another way** (for example by an agent tool): run `pnpm worktree setup` inside it.

Setup symlinks the main checkout's untracked `.env*` and `.dev.vars*` files, checks out `lib`, runs `pnpm install --frozen-lockfile`, and copies the main checkout's `assets-cache/`. The cache is copied, not shared, so parallel builds never write the same file.
```
