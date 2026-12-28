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

**The site's existing files are formatted too,** in a commit of their own. The template's files are formatted, so the patches of recipes after this one start from formatted files, and conflict in a site whose copies aren't. Patches from before this one start from unformatted files, so apply those first (step 9 lists them). A site's posts and other writing are left out, because oxfmt also reformats the code samples inside Markdown, which readers see. The hook also formats whole files: without this step, the first commit that changes a file would reformat all of it.

## Already has it?

The site formats files when they're committed: look for a `pre-commit` file in `.githooks/`, `.husky/` or the folder `git config core.hooksPath` names, or for `lint-staged`, `lefthook` or `simple-git-hooks` in `package.json`. It counts only if the hook runs a formatter: then, with another formatter or hook manager, record it `applied-differently`. A site whose hooks do other things still needs this recipe: see **Adapting it**.

## Reference files

- `.githooks/pre-commit`: the hook, which runs `pre-commit.ts` with Node
- `scripts/git-hooks/pre-commit.ts`: formats the staged files
- `scripts/git-hooks/install.ts`: turns the hook on
- `scripts/git-hooks/git.ts`: runs git, for the other two
- `scripts/git-hooks/hooks.test.ts`: tests the hook and the installer in temporary repos
- `oxfmt.config.ts`: the files oxfmt leaves alone
- `package.json`: the `fmt`, `fmt:check`, `install-hooks` and `prepare` scripts

## Steps

If the site uses a hook manager (Husky, Lefthook, simple-git-hooks), read that bullet in **Adapting it** first: it replaces parts of steps 1, 3, 4, 6 and 8.

1. Copy `.githooks/pre-commit`, `scripts/git-hooks/` and `oxfmt.config.ts`.
2. Change `ignorePatterns` in `oxfmt.config.ts` to the site's own build output, submodules, vendored folders and generated files. Add the folders that hold the site's writing (such as `src/content/**`), unless the person wants them formatted. Files git ignores, and lockfiles, are already left out.
3. If the patch left `package.json` conflicted, resolve that first, or pnpm can't read it. Add the four scripts to `package.json`. If the site has a `prepare` script, add `pnpm install-hooks` to it instead of replacing it.
4. If the site has hooks of its own (in `.git/hooks/`, or the folder `git config core.hooksPath` names), tell the person before going on: they stop running once this one is on. A hook they want to keep moves to `.githooks/`.
5. Install oxfmt, with `CI=1 pnpm add -D oxfmt@^0.82.0` (the template's version) so the hook isn't turned on yet.
6. Record the hook as executable with `git add .githooks && git update-index --chmod=+x .githooks/pre-commit`. In a clone where `core.fileMode` is `false`, git otherwise records it as not executable, and then skips it without failing.
7. Add the AGENTS.md section.
8. After committing, run `pnpm install-hooks`, and tell the person to run it once in each other clone: `pnpm install` skips `prepare` when dependencies are already up to date. Worktrees share their clone's setting.
9. Format the site's existing files, in a commit of their own:
   1. First apply the earlier recipes and revisions the person has chosen whose patches start from unformatted files: 0013 up to revision 3, 0027 up to revision 2, and 0028 to 0031 at revision 1. Later revisions of those recipes start from formatted files, so apply them after this step, though their numbers are lower. If the person asked for this recipe alone, tell them which of those the site doesn't have, since they're harder to apply afterwards.
   2. Run `pnpm fmt`. If it names a file it can't parse, fix the file, or add it to `ignorePatterns` if it's a template or a test fixture, and run it again.
   3. Look through the diff for files that should be in `ignorePatterns` instead, above all posts and other writing (step 2). Restore those, and add them.
   4. Run the site's type check, tests and build, and commit as `Format the whole site with oxfmt`. This is the one step that makes a second commit for the recipe.

   Open branches will conflict with the formatting, so tell the person if there are any. If they put it off, treat it as skipped for now: keep the last bullet of the AGENTS.md section, and remove it in the formatting commit. Until it's done, expect conflicts in the patches of recipes after this one.

The template's `scripts/init.ts` also changed, to commit a new site's setup without the hook. So did a test in `scripts/initSteps.test.ts`, to accept either kind of quote. Sites have already run `init.ts`, so if the patch leaves those files out or they conflict, skip those changes.

## Adapting it

- **Another formatter:** if the site uses Prettier or Biome, keep it, and run it from the hook in place of oxfmt, or skip the recipe. Two formatters would undo each other's changes.
- **A hook manager** (Husky, Lefthook, simple-git-hooks): keep it, since `core.hooksPath` can name only one folder and its hooks would stop running. Run `node scripts/git-hooks/pre-commit.ts` from its pre-commit hook. Leave out `.githooks/`, `install.ts`, the `install-hooks` and `prepare` scripts, and steps 4, 6 and 8. In `hooks.test.ts`, drop the installer's tests, and have the others run the script from a hook they write themselves. Skip the Check's `.githooks` lines, say in AGENTS.md how the site's hooks are installed instead, and record it `applied-differently`.
- **Formatting posts but not their code samples:** set `embeddedLanguageFormatting: "off"` in `oxfmt.config.ts`. Markdown's own syntax still changes (`*this*` becomes `_this_`), so ask first.
- **A site style that differs from oxfmt's defaults** (such as tabs or single quotes): set it in `oxfmt.config.ts`, so files don't change style. The site's files then differ from the template's, so later patches will conflict more often.
- **`.astro` files:** to format them too, set `astro: true` in `oxfmt.config.ts` and add `@astrojs/compiler-rs` as a dev dependency, which oxfmt needs for them.
- **A build that installs dependencies before copying the rest of the site** (such as a Dockerfile): `prepare` fails without `scripts/git-hooks/`. Copy that folder first, or install with `--ignore-scripts` if no package needs its build script.
- **Leaving existing files unformatted:** if the person doesn't want the whole site reformatted, skip step 9 and keep the last bullet of the AGENTS.md section. Expect conflicts when applying later recipes' patches.
- **A Node version before 22.18:** Node can't run the `.ts` scripts directly. Update Node, or run them with `tsx`.
- **`tsconfig.json` rejects the `.ts` imports:** set `allowImportingTsExtensions` (Astro's own configs do).
- **`test.include` in the Vitest config:** add `scripts/**`.

## Check

- `git ls-files -s .githooks` starts with `100755`.
- `pnpm test scripts/git-hooks` passes.
- With the hook on, `git config core.hooksPath` prints `.githooks`. On a throwaway branch, commit a `.ts` file containing `const a  =  1`: `git show HEAD:<file>` has `const a = 1;` (or the same in the site's own style). Delete the branch afterwards.
- `pnpm fmt:check` passes, unless step 9 was skipped.
- The formatting commit (`git show --stat`) changes no posts or other writing, unless the person agreed to it.

## AGENTS.md

If the site's AGENTS.md describes `scripts/`, mention the git hooks in `git-hooks/` there. Add this section. Leave out the last bullet unless step 9 was skipped:

```markdown
## Git Hooks

A fresh `pnpm install` turns on the hooks in `.githooks/`: `scripts/git-hooks/install.ts` sets `core.hooksPath`, which replaces any hooks in `.git/hooks/`. If dependencies were already up to date, pnpm skips that step, so run `pnpm install-hooks` once in a checkout that doesn't have the hooks yet. They aren't installed in CI, and `git commit --no-verify` skips them for one commit. The hook scripts run directly in Node, so they import each other with `.ts` extensions and can't use import aliases.

- **Formatting:** the pre-commit hook runs [oxfmt](https://oxc.rs/docs/guide/usage/formatter) on the staged files and commits the result. In a partly staged file, only the staged part is formatted. `pnpm fmt` formats the whole project and `pnpm fmt:check` lists unformatted files. `oxfmt.config.ts` lists what's left out, and oxfmt skips `.astro` files unless its `astro` option is on. CI doesn't check formatting.
- **Files that were never formatted:** the hook formats a file as a whole, so the first commit that changes one reformats all of it.
```
