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

- `init.ts` writes it for new sites, with every existing recipe marked `applied`.
- An older site without the file gets one the first time an agent upgrades it: the agent runs each recipe's "Already has it?" check and asks you to confirm the results.
- `declined` stops the agent from offering the same optional feature every time. `applied-differently` records that the site has the feature in its own form, so later recipes that build on it know to adapt.

The file goes at the site's root, not in `.claude/`, because it isn't specific to Claude.

### `upgrades/README.md`: the instructions you point the agent at

It tells the agent to:

1. Find Astroflare: the sibling checkout `../astroflare` if there is one, or else clone the template repo into a scratch folder. Pull it to the latest `main`.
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

## Trying it out

The sibling sites give a test without inventing one:

- **The recipe site** is closest to the current starter, with a single workflow, remark and `versions upload`-era settings, so it should need most recipes.
- **The personal website** already has most of these features in its own form, which tests the "Already has it?" checks and `applied-differently`.
- **Quickshare** is the outlier (server output, a Durable Object, a custom Worker entry), which tests the "Adapting it" sections.

Running an upgrade on each, after the first few recipes exist, should show whether the format gives agents enough to go on.

## Open questions

1. Is the template repo public, so an agent can clone it when there's no sibling checkout? If not, the README has to assume the sibling checkout.
2. Recipe granularity: one per item in the port list, or split the bigger ones (item 1 alone covers the workflow split, the PR comment and `init.ts`)? Smaller recipes are easier to apply, check and decline independently; the proposal leans that way.
3. Should `init.ts` let you choose optional recipes when creating a site, recording the rest as `declined`?
