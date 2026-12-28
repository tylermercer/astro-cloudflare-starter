# Upgrade recipes: bringing older Astroflare sites up to date

## Problem

Sites made from Astroflare are copies, not forks: `init.ts` renames things, and each site then goes its own way. When the starter gains a feature (see `2026-12-03-port-niceties-from-sibling-projects.md`), there's no way to bring it to those sites except porting it by hand, as the personal website did with Innerhelm's features over about a dozen commits.

The goal is documentation you can point a coding agent at from inside an older site ("bring this up to date with Astroflare") so it can work out what the site is missing, apply what you choose, and check its work.

## Options considered

- **Merge from the template with git.** The histories are unrelated, and `init.ts` and later edits change the same lines the starter does, so every merge would mostly be conflicts. Rejected.
- **Codemods or a CLI.** Too rigid: the sites differ enough (`.mjs` or `.ts` config, a different cache folder, an extra Worker entry) that scripted edits would break or need a case for each site.
- **A changelog.** Says what changed but not how to tell whether a site already has it, how to adapt it, or how to check it worked. Agents need all three.
- **Recipes: one document per feature, written for an agent, plus a record in each site of which recipes it has.** Recommended.

## Design

### Where the recipes live

A top-level `upgrades/` folder in Astroflare:

```
upgrades/
  README.md                       ← the entry point you point an agent at
  0001-gitignore-agent-folders.md
  0002-claude-settings-deny-env.md
  0003-wrangler-preview-deploys.md
  ...
```

They sit outside `design-docs/` because they're instructions to follow, not a record of decisions. CI already ignores `design-docs/**`; `upgrades/**` should be added to `paths-ignore` too.

Each recipe covers one change that a site can apply, check or decline on its own. Big items in the port list are split: the workflow split, for example, becomes separate recipes for the production workflow, the PR deploy workflow, the pipeline duration in the PR comment, and the demo path.

Recipes are numbered in the order they're added, which is also the order to apply them in, so dependencies always point backwards. They're **append-only**: once a site might have applied a recipe, it isn't rewritten. A later change to the same feature gets a new recipe (`0017-service-worker-precache-from-build`) that describes the change from the earlier one, so a site that applied the first version gets just the difference.

### The code in Astroflare is the reference

A recipe doesn't paste code. It names the files in Astroflare that implement the feature and explains what they do and why, so the agent copies the current, tested version and adapts it to the site. This keeps one copy of each piece of code, and the recipes stay short.

### Recipe format

```markdown
---
id: 0003-wrangler-preview-deploys
title: Deploy PR previews with `wrangler preview`
added: 2026-12-10
requires: [0002-claude-settings-deny-env]
optional: false
---

## What and why

Two or three sentences: what the site gains, and why it's done this way.

## Already has it?

How to tell, including when the site did it differently. For example:
the PR workflow runs `wrangler preview --name`, and `astro.config` has
`session: false` at the top level. Treat a site that does the same thing
another way as having it, and say what's different.

## Reference files

- `.github/workflows/pr-deploy.yml`: the deploy step and URL parsing
- `astro.config.mjs`: `session: false`, with its comment
- `wrangler.jsonc`: `workers_dev`, `preview_urls`, `previews`

## Steps

1. ...

## Adapting it

Known ways sites differ and what to do about each: an extra Worker entry,
a custom domain or none, `wrangler.toml` instead of `.jsonc`, ...

## Check

Commands to run and what should happen: `pnpm check`, `pnpm test`,
`pnpm build`, and for this recipe, that `dist/` contains no `SESSION`
binding in its generated wrangler config.

## AGENTS.md

The section to add to or change in the site's AGENTS.md, so later
agents know the feature is there.
```

`optional: true` marks features that not every site should have (keeping the whole site out of search engines, saving every page offline, Pagefind). The agent asks about these rather than applying them.

### What each site records: `astroflare.json`

```json
{
  "template": "https://github.com/tylermercer/astro-cloudflare-starter",
  "recipes": {
    "0001-gitignore-agent-folders": "applied",
    "0002-claude-settings-deny-env": "applied",
    "0003-wrangler-preview-deploys": "applied",
    "0008-site-noindex": "declined",
    "0012-service-worker": "applied-differently"
  }
}
```

- `init.ts` writes it for new sites, with every existing recipe marked `applied`. Sites made before this file existed have none, and are handled by the next point.
- An older site without the file gets one the first time an agent upgrades it: the agent runs each recipe's "Already has it?" check and asks you to confirm the results.
- `declined` stops the agent from offering the same optional feature every time. `applied-differently` records that the site has the feature in its own form, so later recipes that build on it know to adapt.

The file goes at the site's root, not in `.claude/`, because it isn't specific to Claude.

### `upgrades/README.md`: the instructions you point the agent at

It tells the agent to:

1. Find Astroflare: the sibling checkout `../astroflare` if there is one (pulled to the latest `main`), or else a shallow clone of the public template repo, `https://github.com/tylermercer/astro-cloudflare-starter`, into a scratch folder.
2. Read the site's `astroflare.json`, or create it as described above.
3. List the recipes the site hasn't applied or declined, in number order, noting which are optional, and ask which to apply. Default: every required recipe, no optional ones.
4. Create a branch and apply the chosen recipes in order, **one commit per recipe**, running each recipe's check before committing. If a check fails, stop and report rather than moving on, since later recipes may depend on it.
5. Update `astroflare.json` and the site's AGENTS.md in the same commit as each recipe.
6. Summarize what was applied, adapted or skipped, and why.

Then upgrading a site is one prompt, run from inside the site:

> Bring this site up to date with Astroflare by following `../astroflare/upgrades/README.md`.

### Optional: a skill

A user-level Claude Code skill (`~/.claude/skills/astroflare-upgrade/SKILL.md`) that only says "follow `upgrades/README.md` in the Astroflare repo" would let you type `/astroflare-upgrade` in any site. It must not repeat the steps, so the README stays the only copy. It isn't needed to start; add it if the prompt above gets tiresome.

### Keeping recipes in step with the starter

Add to Astroflare's AGENTS.md: any PR that adds or changes a feature a site would want must add a recipe in the same PR. The port list in `2026-12-03-port-niceties-from-sibling-projects.md` becomes the first batch: as each item is built into Astroflare, its recipe is written with it, while the details are fresh.

That rule, and anything else about maintaining the template, only makes sense in Astroflare itself, not in sites made from it. See the next section.

### What `init.ts` does

`init.ts` stays simple: it asks no questions about optional features, and every site starts with all of them. Instead:

- **It removes the template-only parts of AGENTS.md.** These go between marker comments:

  ```markdown
  <!-- template-only:start -->

  ## Maintaining the template

  - Any PR that adds or changes a feature a site would want adds a recipe
    to `upgrades/` in the same PR (see `upgrades/README.md`).
  - Recipes are append-only. ...
  - When `init.ts` starts touching a new file, ...

  <!-- template-only:end -->
  ```

  `init.ts` deletes everything from each start marker to its end marker, including the markers. Any file can use the markers, but AGENTS.md is the one that needs them now. The README's template-only parts (such as "Use this repo as a template") could use them later.

- **It deletes `upgrades/` and the template's `design-docs/`.** A site reads recipes from the template, so a local copy would only go stale, and the template's design docs describe the template's decisions, not the site's. It leaves an empty `design-docs/` folder for the site's own.
- **It writes `astroflare.json`** with every recipe marked `applied`.
- **Its closing message** says how to trim and update the site:

  > Your site includes every Astroflare feature. To remove any you don't need, ask your coding agent, for example: "Remove the service worker and offline page." To bring in features added to Astroflare later, ask: "Bring this site up to date with Astroflare by following `upgrades/README.md` in https://github.com/tylermercer/astro-cloudflare-starter."

  The site's AGENTS.md should carry the same pointer in a short "Astroflare" section, so agents working in the site know where it came from and how to update it.

A feature removed on request should also be marked `declined` in `astroflare.json`, so a later upgrade doesn't add it back. Each recipe's "AGENTS.md" section names the feature, which is how an agent finds the matching recipe when asked to remove one; the "Astroflare" section of the site's AGENTS.md tells it to update `astroflare.json` when it does.

## Trying it out

The sibling sites give a test without inventing one:

- **The recipe site** is closest to the current starter, with a single workflow, remark and `versions upload`-era settings, so it should need most recipes.
- **The personal website** already has most of these features in its own form, which tests the "Already has it?" checks and `applied-differently`.
- **Quickshare** is the outlier (server output, a Durable Object, a custom Worker entry), which tests the "Adapting it" sections.

Running an upgrade on each, after the first few recipes exist, should show whether the format gives agents enough to go on.

## Decisions

- The template repo is public, so agents can clone it when there's no sibling checkout.
- Recipes are small: big port-list items are split into several.
- `init.ts` asks nothing about features. It removes template-only instructions and files, and tells you how to remove features with a coding agent.

## Planned recipes

Each recipe is built on its own branch, stacked on the one before. At the bottom are `recipes/setup` (the `upgrades/` README, the recipe test, and the `init.ts` changes) and `recipes/design-refresh` (a new look for the template, with Figtree and recipe 0001 for Fontaine). The visual design itself has no recipe, since each site has its own.

| Recipe                               | Port list item                       |
| ------------------------------------ | ------------------------------------ |
| `0001-metric-matched-font-fallbacks` | 9 (with the design refresh)          |
| `0002-gitignore-agent-folders`       | 14                                   |
| `0003-claude-settings-deny-env`      | 15                                   |
| `0004-lib-submodule-update`          | 4 (submodule)                        |
| `0005-wrangler-config-refresh`       | 11 (`wrangler.jsonc`)                |
| `0006-astro-sessions-off`            | 2                                    |
| `0007-type-checking`                 | 11 (`astro check`, `wrangler types`) |
| `0008-environment-helpers`           | 11 (env helpers)                     |
| `0009-feature-flags`                 | 11 (flags)                           |
| `0010-production-workflow`           | 1                                    |
| `0011-pr-deploy-workflow`            | 1, 2                                 |
| `0012-pr-deploy-duration`            | 1                                    |
| `0013-pr-demo-path`                  | 3                                    |
| `0014-prune-assets-cache`            | 4                                    |
| `0015-upgrade-to-astro-7-4`          | (needed by Sätteri)                  |
| `0016-satteri-markdown`              | 5                                    |
| `0017-page-metadata`                 | 7                                    |
| `0018-theme-color-meta`              | 7                                    |
| `0019-structured-data`               | 6                                    |
| `0020-robots-ai-crawlers`            | 8                                    |
| `0021-pwa-icons-manifest`            | 8                                    |
| `0022-sitemap`                       | 8                                    |
| `0023-dev-hostname`                  | 10                                   |
| `0024-service-worker-offline`        | 12                                   |
| `0025-worktree-script`               | 13                                   |
| `0026-agents-md-conventions`         | 16                                   |

Left for later: `agent-build` (no content collection yet), and the optional features (keeping a site out of search engines, saving every page offline, serving only on a custom domain).

## Things to fix in `init.ts` along the way

- It waits for the site at `https://<name>.<subdomain>.workers.dev`. Once sites on custom domains turn workers.dev off (port list, item 2), that URL won't exist, so it should take the URL from the deploy instead, or stop waiting and link to the Actions run.
- It opens the Cloudflare dashboard with `open`, which only exists on macOS. Linux has `xdg-open`.
