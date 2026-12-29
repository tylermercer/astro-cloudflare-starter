# Astroflare upgrade recipes

Sites made from Astroflare are copies of it, not forks, so they don't get features added to the template later. Each numbered Markdown file in this folder is a **recipe**: the instructions for adding one of those features to an existing site. Coding agents follow them; people can too. Newer recipes come with a patch, which git applies to the site first, so the agent starts from the template's own change and only has to finish it where the site differs.

If you're an agent and someone pointed you here from inside a site made from Astroflare, follow [Upgrading a site](#upgrading-a-site). To add one feature to any Astro site, including one that wasn't made from Astroflare, follow [Applying one recipe](#applying-one-recipe). If you're changing Astroflare itself, see [Writing a recipe](#writing-a-recipe).

## Upgrading a site

### 1. Find the template

Use a checkout of Astroflare beside the site (`../astroflare`) if there is one and it's on `main` with no uncommitted changes, after running `git pull` on it. If it's on another branch, or has changes, someone may be working in it: leave it alone, and clone instead. Otherwise clone the public repo into a temporary folder:

```bash
git clone https://github.com/tylermercer/astro-cloudflare-starter <temp-folder>
```

Clone it with its history (not `--depth 1`): applying a recipe's patch needs the older versions of the files it changes.

In the recipes, paths without a prefix (such as `src/utils/env.ts`) are in the template. Copy from there, not from memory: the template's code is the reference, and it's tested. Where a recipe names one of the template's conventions (its constants file, its base layout), use the site's equivalent: see [Template conventions](#template-conventions).

### 2. Read or create the site's `astroflare.json`

The site records which recipes it has in `astroflare.json` at its root, with the revision of each that it has (see [Revisions](#revisions)):

```json
{
  "template": "https://github.com/tylermercer/astro-cloudflare-starter",
  "recipes": {
    "0002-gitignore-agent-folders": { "status": "applied", "revision": 1 },
    "0013-pr-demo-path": { "status": "declined" },
    "0024-service-worker-offline": { "status": "applied-differently", "revision": 2 }
  }
}
```

An older entry is just the status (`"0002-gitignore-agent-folders": "applied"`), which means revision 1. Leave those as they are, and write the full form when you apply or revise the recipe. A declined recipe has no revision.

| Status                | Meaning                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------- |
| `applied`             | The site has the feature as the recipe describes it.                                    |
| `applied-differently` | The site has the feature in its own form. Later recipes that build on it need adapting. |
| `declined`            | The site doesn't want the feature. Don't offer it again unless asked.                   |

If the file doesn't exist, the site predates it. Create it: for each recipe, run its **Already has it?** check against the site and record `applied` or `applied-differently`, at the recipe's current revision, with a note for the person on what's different. Leave out recipes the site doesn't have, except where **Already has it?** says to record the recipe `declined` because it can't apply to the site (such as `0004-lib-submodule-update` for a site with no `lib` submodule).

A site with a feature in its own form (`applied-differently`) may lack parts of the recipe's version: a sitemap that `robots.txt` doesn't link, page metadata without a `noindex` option. Don't fill those gaps while taking stock. List them in your note, and offer to fill them as a separate change. A later recipe that needs one of the missing parts says so, and you can add it then. Show the person the results and have them confirm before going on. Then add the "Astroflare" section that `init.ts` gives new sites to the end of the site's AGENTS.md (its text is `ASTROFLARE_AGENTS_SECTION` in the template's `scripts/initSteps.ts`), so the site's agents know what `astroflare.json` is for.

### 3. Choose what to apply

List every recipe that isn't in `astroflare.json`, in number order, with its title and one line on what it does. List separately every recipe the site has (`applied` or `applied-differently`) at a lower revision than the recipe's `revision` (1 when it has none), with one line on what each later revision changes; apply those along with the new ones, unless the person says otherwise. Leave out recipes whose `assumes` the site doesn't meet (see [What recipes assume](#what-recipes-assume)), and say which and why. A site on Cloudflare Pages doesn't meet `cloudflare-workers` until `0000-pages-to-workers` moves it: when that recipe is among those chosen, judge the rest as if it were applied. If `0000-pages-to-workers` is missing from `astroflare.json` but the site already deploys to Workers (its **Already has it?** check passes, as it does for sites made from the template before that recipe existed), record it `applied` without asking. Recipes with `opt-in: true` are offered, not assumed. Unless the person says otherwise, apply every recipe that isn't opt-in, and no opt-in ones. If a recipe's `requires` names one the site declined, say so and skip it unless the person decides otherwise.

### 4. Apply them

Work on a new branch. For each chosen recipe, in number order:

Apart from `0000-pages-to-workers`, recipes are numbered in the order they were written, which isn't always the order their needs allow: a few need packages that a later recipe upgrades (`0006-astro-sessions-off` needs Astro 7.2, which `0015-upgrade-to-astro-7-4` brings). When a recipe says it needs a later one, or its check fails for that reason, apply the later recipe first and say so in your report. Another exception is `0032-format-on-commit`, which formats the whole site: its step 9 says which revisions of earlier recipes come before it and which after.

A recipe the site has at an older revision needs only what changed since: follow [Bringing a recipe up to date](#bringing-a-recipe-up-to-date) instead.

1. If it has a patch (`NNNN-slug.patch` beside the recipe), apply it: see [Applying a patch](#applying-a-patch). The patch makes the recipe's changes to the files the site still shares with the template. A recipe may have only revision patches. Before applying one, read its entry under **Revisions**, and do first anything the entry says comes before the patch. Then apply its revision patches (`NNNN-slug.r2.patch` and on), in order, resolving each one's conflicts and committing before the next, since the script needs a clean tree (squash these commits into the recipe's one commit at the end): the Steps describe the recipe as revised, and the first patch only the feature as first written.
2. Follow its **Steps**, adapting to the site as its **Adapting it** section describes. Where the patch applied, check its changes against the Steps and do what it didn't (it leaves out the lockfile, AGENTS.md and anything outside the code, such as packages to install or settings in a dashboard). Sites differ from the template in ways no recipe foresees; when that happens, keep to what the recipe is for, and say what you did differently. The template's files hold every recipe's changes, so a file a recipe says to copy may also hold later recipes' work: copy only what this recipe adds. Where that's not obvious (the workflows), the recipe lists the parts that belong to later ones.
3. Run its **Check**. If it fails and you can't fix it, stop and report. Later recipes may depend on this one.
4. Add or update the site's AGENTS.md as its **AGENTS.md** section says. Put a new section next to related ones, or at the end, but before the "Astroflare" section, which stays last. If the recipe adds to a section the site doesn't have (because it has its own form of the recipe that made the section), add the text to the site's section on the same subject, or start one.
5. Record the recipe in `astroflare.json`, with its current revision.
6. Commit, with the recipe's title as the commit subject, so each recipe is one commit.

### Bringing a recipe up to date

For a recipe the site has at an older revision, follow each entry under its **Revisions** section after the site's revision, in order. For each:

1. If the revision has a patch (`NNNN-slug.rN.patch`), apply it, unless the entry gives something to do before it: see [Applying a patch](#applying-a-patch), with `NNNN-slug.rN` as the id.
2. Follow the entry's steps, and check the patch's changes against them, as for a recipe's Steps. If the site has the recipe `applied-differently`, make the same change to its form of the feature: the entry says what the change is for.
3. Make any change the entry gives for the site's AGENTS.md.

Then run the recipe's **Check**, record the new revision in `astroflare.json`, and commit, with the subject `Revise <recipe title> to revision N`.

### 5. Report

Summarize what was applied, what was brought up to which revision, what was applied differently and how, and what was skipped and why.

### Removing a feature

If someone asks to remove a feature that came from Astroflare, find the recipe that added it (its **AGENTS.md** section names the feature), undo its steps, remove what it added to AGENTS.md, and mark it `declined` in `astroflare.json` so a later upgrade doesn't bring it back. Check whether any applied recipe `requires` it first, and say so if one does.

## Applying one recipe

For adding one feature to a site, whether or not it was made from Astroflare:

1. **Find the template** as in [step 1](#1-find-the-template) above, and read the recipe.
2. **Check its `assumes`.** If the site doesn't meet one (for example, it isn't deployed to Cloudflare Workers and the recipe assumes `cloudflare-workers`), stop and tell the person, unless the recipe's **Adapting it** section covers that case. A site on Cloudflare Pages can meet `cloudflare-workers` by applying `0000-pages-to-workers` first: offer it.
3. **Check its `requires`.** For each required recipe, run that recipe's **Already has it?** check against the site. A requirement is met when the site has the feature, even if it built it differently (its own SEO component can stand in for `0017-page-metadata`). If it isn't met, ask the person whether to apply that recipe first, the same way.
4. **Apply it** as in [step 4](#4-apply-them), revision patches included, mapping the [template conventions](#template-conventions) to the site's own. Apply the recipe's patch if the site was made from Astroflare, or has an `astroflare.json` (it has been upgraded with recipes, so it shares their files with the template, even if it predates it): conflicts there are ordinary, and [Applying a patch](#applying-a-patch) says how to resolve them. Any other site shares too few files with the template for the patch to merge, so read the patch as a reference instead.
5. **Record it** in `astroflare.json`, with its current revision, if the site has one. If it doesn't, don't create one unless the person wants to track recipes; a site not made from Astroflare may never apply another.

## Applying a patch

A recipe's patch is the diff that added the feature to the template, and a revision's patch (`NNNN-slug.rN.patch`) is the diff that revised it. From inside the site, with the site's changes committed, run the template's script (it needs Node 24 or later, and no install):

```bash
node <template>/upgrades/apply-patch.ts NNNN-slug
```

For a revision's patch, give its id: `NNNN-slug.r2`.

It fetches the template's objects into the site's repository (no branch, nothing merged), so git has the versions of each file the patch starts from, and applies the patch with `git apply --3way`. Then it reports:

- **Applied cleanly:** the site had these files as the template did. Review them like any other change.
- **Applied with conflicts:** the site changed the same lines. Resolve the conflict markers, keeping the site's changes and what the recipe is for, and `git add` each file. A file the site has reformatted (tabs for spaces, say) conflicts as a whole: take the site's side, and make the patch's change in it by hand. The template has been formatted with oxfmt since `0032-format-on-commit`, so expect this when a site is formatted and the patch is older than that, or the other way round. In a formatted site, run `pnpm fmt` afterwards.
- **Left out:** files the site moved or deleted, or (for a file the patch adds) already has. Make those changes by hand, from the recipe's Steps and the patch itself.
- **Lines naming the template:** its project name (`astroflare`), Workers subdomain (`tmercer`) or theme color (`#CC5500`), which `init.ts` replaced in the site with its own. Change them to the site's, where they differ: a site on the template's Cloudflare account has the same subdomain.

Conflicts are most likely where an earlier recipe is `applied-differently`, since the patch expects the template's version of it.

Without Node 24, the same thing by hand: `git fetch <template> HEAD`, then `git apply --3way <template>/upgrades/NNNN-slug.patch`. `git apply` applies all or nothing, so add `--exclude=<path>` for each file it says doesn't exist or already exists, until the rest applies.

## What recipes assume

Each recipe's `assumes` lists what the site has to have for the recipe to apply. An empty list means any site. The terms:

| Term                 | Meaning                                                                                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `astro`              | The site is built with Astro.                                                                                                                                                 |
| `cloudflare-pages`   | It deploys to Cloudflare Pages. Only `0000-pages-to-workers` assumes it, and moves the site to Workers.                                                                       |
| `cloudflare-workers` | It deploys to Cloudflare Workers with `@astrojs/cloudflare` and wrangler.                                                                                                     |
| `github-actions`     | Its CI runs on GitHub Actions.                                                                                                                                                |
| `pnpm`               | Its scripts and CI use pnpm. Other package managers usually just need the commands translated; only recipes that write pnpm into scripts, workflows or shell scripts list it. |
| `lib-submodule`      | It has the shared `lib` git submodule (tylermercer/utils).                                                                                                                    |
| `claude-code`        | Its contributors use Claude Code.                                                                                                                                             |

## Template conventions

Recipes are written against the template's layout. A site that differs has equivalents; use them, and don't add the template's structure just to match.

| When a recipe says         | In the template                                                                                                      | In another site                                                                                                                                                                                                                                                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The site's constants       | `src/site.ts`: `SITE_NAME`, `SITE_DESCRIPTION`, `THEME_COLOR`                                                        | Wherever the site keeps its name and metadata (a config file, a content collection).                                                                                                                                                                                                                                             |
| The base layout            | `src/layouts/Base.astro`, which writes `<head>` for every page                                                       | The layout or head component every page goes through.                                                                                                                                                                                                                                                                            |
| A util                     | `src/utils/<name>.ts`, one function per file, imported as `@utils/<name>`, tested in `<name>.test.ts` beside it      | The site's helpers folder and import style.                                                                                                                                                                                                                                                                                      |
| Color tokens               | The Radix scales generated in `src/styles/theme.scss`: `--gray-1` to `--gray-12` and `--primary-1` to `--primary-12` | The site's custom properties for the same roles (page background, text, accent).                                                                                                                                                                                                                                                 |
| The environment helpers    | `src/utils/env.ts`, from `0008-environment-helpers`                                                                  | The site's own checks, or `import.meta.env.DEV` for "running locally".                                                                                                                                                                                                                                                           |
| Tests                      | Vitest, `pnpm test`, finding `*.test.ts` files anywhere                                                              | The site's test runner. If it has none, ask the person whether to add Vitest (copy `vitest.config.ts`) or skip the tests. If its config sets `test.include`, add the folders of the tests a recipe brings (such as `scripts/**`).                                                                                                |
| Layout and utility classes | `l-*` and `u-*` classes from `src/styles/` (`l-column`, `u-guttered-lg`, `u-muted`)                                  | The site's own classes. Check each class in markup a recipe copies against the site's CSS: a class with the same name may do something else. If the site has no `l-column`, its `l-stack` may be the template's old column: see revision 2 of `0026-agents-md-conventions`, which a site can apply even if it declined the rest. |

## Writing a recipe

Any change to Astroflare that a site made from it would want comes with a recipe, in the same PR.

- **File name:** `NNNN-short-slug.md`, numbered one past the highest existing recipe. (`0000-pages-to-workers` comes before the first, because the rest assume what it does.) The number is also the order sites apply them in, so a recipe can only require earlier ones.
- **Dependency upgrades** are named after the version they reach, such as `upgrade-to-astro-7-4`, and each `requires` the previous upgrade of the same package, so sites apply them in order. Name the main package; list the packages that move with it (such as the Cloudflare adapter and wrangler) in the recipe.
- **One change per recipe.** If a site might want part of a change without the rest, split it.
- **Change a recipe in place; don't stack recipes for small fixes.** A fix or refinement to something a recipe already set up (a missing step, a bug in its code, a better default) is a [revision](#revising-a-recipe) of that recipe. A new feature, or a change a site might want without the recipe's feature or decline on its own, is a new recipe that `requires` the old one. Changes that sites don't get at all (the template's own design, its template-only files, wording in docs) need neither.
- **Make a patch** when the recipe's PR changes files a site has (for a revision, see [Revising a recipe](#revising-a-recipe)). Commit the feature, then run `node upgrades/make-patch.ts NNNN-short-slug`, which writes `upgrades/NNNN-short-slug.patch`: the diff from where the branch left `origin/main` to `HEAD`, without the paths `init.ts` deletes, AGENTS.md, `pnpm-lock.yaml` and the PR demo path files (`PATCH_EXCLUDES` in `patches.ts`). It diffs the files `init.ts` strips template-only blocks from (`TEMPLATE_MARKED_FILES`) without those blocks, as sites have them, so a patch never brings them back, and a change only inside a block needs no patch. If the PR has more than one recipe, give each its own `--from` and `--to` commits. Remake it after any later commit to the feature: the Recipe Patches workflow fails a PR whose patches are out of step with it or leave out a file it changes. A recipe that's only instructions has no patch, and neither do 0001 to 0026, which were written after their features were built.
- **Have it reviewed** before opening the PR, and again after changing it: ask Claude Code to run the `recipe-reviewer` agent (`.claude/agents/recipe-reviewer.md`) on the recipe's id. It reads the recipe and patch as an agent applying them to an unfamiliar site would, and reports what's ambiguous, missing or unchecked. Fix what it finds, or say in the PR why not.
- **Point at the code; don't paste it.** Name the template files and say what they do and why. Short snippets are fine where the change is a line or two in a file the site has already changed (such as `astro.config.ts` or a workflow).
- **Say what it assumes.** List in `assumes` every term from [What recipes assume](#what-recipes-assume) the recipe can't work without. If a site without it could still use part of the recipe, say how under **Adapting it**. A new kind of assumption needs a new term, added to that table and to `ASSUMPTIONS` in `recipes.test.ts`.
- **Opt-in recipes** (`opt-in: true`) are for features that not every site should have, so they're applied only when the person asks for them. Since every site starts with all of the template's features, these are rare: features in the template are removed on request rather than declined up front.

### Revising a recipe

Sites record the revision of each recipe they have, so an upgrade brings them up to date when a recipe changes. To revise one:

1. Change the recipe so it describes the feature as it should now be, for a site applying it from scratch: its Steps, Check, Adapting it and AGENTS.md sections.
2. Raise its `revision` by one (a recipe without one is at 1, so its first revision is 2).
3. Add an entry for the revision at the end of its **Revisions** section (start the section after **AGENTS.md** if it has none): a `### Revision N (YYYY-MM-DD)` heading, then what changed and why, and the steps that bring a site that has revision N−1 up to date, including any change to the site's AGENTS.md. Don't list what the patch does line by line; say what it changes and what it doesn't cover.
4. If the change touches files a site has, commit it and run `node upgrades/make-patch.ts NNNN-slug.rN`, which writes `NNNN-slug.rN.patch` the same way as a recipe's patch. Leave the recipe's earlier patches as they are: a patch on `main` never changes, since a site applying the recipe from scratch applies each in turn.

Fixing a mistake in a recipe's wording that doesn't change what a site ends up with isn't a revision: edit it without raising `revision`.

### Format

`revision` and **Revisions** are only for a recipe that has been [revised](#revising-a-recipe).

```markdown
---
id: NNNN-short-slug
title: Imperative sentence, used as the commit subject
added: YYYY-MM-DD
requires: [NNNN-other-recipe]
assumes: [astro, cloudflare-workers]
opt-in: false
revision: 2
---

## What and why

What the site gains, and why it's done this way.

## Already has it?

How to tell whether a site has the feature, including in a different form.

## Reference files

- `path/in/template`: what it does

## Steps

1. ...

## Adapting it

Known ways sites differ and what to do about each.

## Check

Commands to run and what should happen.

## AGENTS.md

The section to add to the site's AGENTS.md, or "Nothing", with the reason.

## Revisions

Only once it's revised.

### Revision 2 (YYYY-MM-DD)

What changed and why, and how to bring a site at revision 1 up to date.
```
