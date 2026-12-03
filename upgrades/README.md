# Astroflare upgrade recipes

Sites made from Astroflare are copies of it, not forks, so they don't get features added to the template later. Each file in this folder is a **recipe**: the instructions for adding one of those features to an existing site. Coding agents follow them; people can too.

If you're an agent and someone pointed you here from inside a site made from Astroflare, follow [Upgrading a site](#upgrading-a-site). To add one feature to any Astro site, including one that wasn't made from Astroflare, follow [Applying one recipe](#applying-one-recipe). If you're changing Astroflare itself, see [Writing a recipe](#writing-a-recipe).

## Upgrading a site

### 1. Find the template

Use a checkout of Astroflare beside the site (`../astroflare`) if there is one, after running `git pull` on its `main` branch. Otherwise make a shallow clone of the public repo into a temporary folder:

```bash
git clone --depth 1 https://github.com/tylermercer/astro-cloudflare-starter <temp-folder>
```

In the recipes, paths without a prefix (such as `src/utils/env.ts`) are in the template. Copy from there, not from memory: the template's code is the reference, and it's tested. Where a recipe names one of the template's conventions (its constants file, its base layout), use the site's equivalent: see [Template conventions](#template-conventions).

### 2. Read or create the site's `astroflare.json`

The site records which recipes it has in `astroflare.json` at its root:

```json
{
  "template": "https://github.com/tylermercer/astro-cloudflare-starter",
  "recipes": {
    "0002-gitignore-agent-folders": "applied",
    "0013-pr-demo-path": "declined",
    "0024-service-worker-offline": "applied-differently"
  }
}
```

| Status | Meaning |
| --- | --- |
| `applied` | The site has the feature as the recipe describes it. |
| `applied-differently` | The site has the feature in its own form. Later recipes that build on it need adapting. |
| `declined` | The site doesn't want the feature. Don't offer it again unless asked. |

If the file doesn't exist, the site predates it. Create it: for each recipe, run its **Already has it?** check against the site and record `applied` or `applied-differently`, with a note for the person on what's different. Leave out recipes the site doesn't have. Show the person the results and have them confirm before going on. Then add the "Astroflare" section that `init.ts` gives new sites to the end of the site's AGENTS.md (its text is `ASTROFLARE_AGENTS_SECTION` in the template's `scripts/initSteps.ts`), so the site's agents know what `astroflare.json` is for.

### 3. Choose what to apply

List every recipe that isn't in `astroflare.json`, in number order, with its title and one line on what it does. Leave out recipes whose `assumes` the site doesn't meet (see [What recipes assume](#what-recipes-assume)), and say which and why. Recipes with `opt-in: true` are offered, not assumed. Unless the person says otherwise, apply every recipe that isn't opt-in, and no opt-in ones. If a recipe's `requires` names one the site declined, say so and skip it unless the person decides otherwise.

### 4. Apply them

Work on a new branch. For each chosen recipe, in number order:

1. Follow its **Steps**, adapting to the site as its **Adapting it** section describes. Sites differ from the template in ways no recipe foresees; when that happens, keep to what the recipe is for, and say what you did differently.
2. Run its **Check**. If it fails and you can't fix it, stop and report. Later recipes may depend on this one.
3. Add or update the site's AGENTS.md as its **AGENTS.md** section says.
4. Record the recipe in `astroflare.json`.
5. Commit, with the recipe's title as the commit subject, so each recipe is one commit.

### 5. Report

Summarize what was applied, what was applied differently and how, and what was skipped and why.

### Removing a feature

If someone asks to remove a feature that came from Astroflare, find the recipe that added it (its **AGENTS.md** section names the feature), undo its steps, remove what it added to AGENTS.md, and mark it `declined` in `astroflare.json` so a later upgrade doesn't bring it back. Check whether any applied recipe `requires` it first, and say so if one does.

## Applying one recipe

For adding one feature to a site, whether or not it was made from Astroflare:

1. **Find the template** as in [step 1](#1-find-the-template) above, and read the recipe.
2. **Check its `assumes`.** If the site doesn't meet one (for example, it isn't deployed to Cloudflare Workers and the recipe assumes `cloudflare-workers`), stop and tell the person, unless the recipe's **Adapting it** section covers that case.
3. **Check its `requires`.** For each required recipe, run that recipe's **Already has it?** check against the site. A requirement is met when the site has the feature, even if it built it differently (its own SEO component can stand in for `0017-page-metadata`). If it isn't met, ask the person whether to apply that recipe first, the same way.
4. **Apply it** as in [step 4](#4-apply-them), mapping the [template conventions](#template-conventions) to the site's own.
5. **Record it** in `astroflare.json` if the site has one. If it doesn't, don't create one unless the person wants to track recipes; a site not made from Astroflare may never apply another.

## What recipes assume

Each recipe's `assumes` lists what the site has to have for the recipe to apply. An empty list means any site. The terms:

| Term | Meaning |
| --- | --- |
| `astro` | The site is built with Astro. |
| `cloudflare-workers` | It deploys to Cloudflare Workers with `@astrojs/cloudflare` and wrangler. |
| `github-actions` | Its CI runs on GitHub Actions. |
| `pnpm` | Its scripts and CI use pnpm. Other package managers usually just need the commands translated; only recipes that write pnpm into scripts, workflows or shell scripts list it. |
| `lib-submodule` | It has the shared `lib` git submodule (tylermercer/utils). |
| `claude-code` | Its contributors use Claude Code. |

## Template conventions

Recipes are written against the template's layout. A site that differs has equivalents; use them, and don't add the template's structure just to match.

| When a recipe says | In the template | In another site |
| --- | --- | --- |
| The site's constants | `src/site.ts`: `SITE_NAME`, `SITE_DESCRIPTION`, `THEME_COLOR` | Wherever the site keeps its name and metadata (a config file, a content collection). |
| The base layout | `src/layouts/Base.astro`, which writes `<head>` for every page | The layout or head component every page goes through. |
| A util | `src/utils/<name>.ts`, one function per file, imported as `@utils/<name>`, tested in `<name>.test.ts` beside it | The site's helpers folder and import style. |
| Color tokens | The Radix scales generated in `src/styles/theme.scss`: `--gray-1` to `--gray-12` and `--primary-1` to `--primary-12` | The site's custom properties for the same roles (page background, text, accent). |
| The environment helpers | `src/utils/env.ts`, from `0008-environment-helpers` | The site's own checks, or `import.meta.env.DEV` for "running locally". |
| Tests | Vitest, `pnpm test` | The site's test runner. If it has none, ask the person whether to add Vitest (copy `vitest.config.ts`) or skip the tests. |

## Writing a recipe

Any change to Astroflare that a site made from it would want comes with a recipe, in the same PR.

- **File name:** `NNNN-short-slug.md`, numbered one past the highest existing recipe. The number is also the order sites apply them in, so a recipe can only require earlier ones.
- **Dependency upgrades** are named after the version they reach, such as `upgrade-to-astro-7-4`, and each `requires` the previous upgrade of the same package, so sites apply them in order. Name the main package; list the packages that move with it (such as the Cloudflare adapter and wrangler) in the recipe.
- **One change per recipe.** If a site might want part of a change without the rest, split it.
- **Append-only.** Once a recipe is on `main`, sites may have applied it, so don't change what it does. Fix mistakes in its wording, but a later change to the same feature gets a new recipe that describes the difference from the earlier one, and `requires` it.
- **Point at the code; don't paste it.** Name the template files and say what they do and why. Short snippets are fine where the change is a line or two in a file the site has already changed (such as `astro.config.mjs` or a workflow).
- **Say what it assumes.** List in `assumes` every term from [What recipes assume](#what-recipes-assume) the recipe can't work without. If a site without it could still use part of the recipe, say how under **Adapting it**. A new kind of assumption needs a new term, added to that table and to `ASSUMPTIONS` in `recipes.test.ts`.
- **Opt-in recipes** (`opt-in: true`) are for features that not every site should have, so they're applied only when the person asks for them. Since every site starts with all of the template's features, these are rare: features in the template are removed on request rather than declined up front.

### Format

```markdown
---
id: NNNN-short-slug
title: Imperative sentence, used as the commit subject
added: YYYY-MM-DD
requires: [NNNN-other-recipe]
assumes: [astro, cloudflare-workers]
opt-in: false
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
```
