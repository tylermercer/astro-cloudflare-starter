# Recipe patches: giving agents a head start with git

## Problem

An agent applying a recipe (see `2026-12-03-upgrade-recipes.md`) rebuilds the feature by hand: it reads the recipe, opens the template files the recipe names, and copies and adapts them into the site. For a site that's still close to the template, most of that work is mechanical, and the agent can get it subtly wrong (a missed line, a comment left out, an import in the wrong place).

Git already knows how to carry a change from one tree to another and point out exactly where the two have diverged. The upgrade recipes design rejected merging the template into sites because the histories are unrelated and every merge would mostly be conflicts. That's true of the whole history, but not of a single feature's diff: applied with a three-way merge, it applies cleanly wherever the site still matches the template, and leaves conflict markers only where the site has changed the same lines.

## Design

### A patch beside the recipe

A recipe can come with `upgrades/NNNN-slug.patch`: the diff of the feature's implementation, from the template as it was before the feature to the template with it. The recipe's prose stays the source of truth (what the feature is for, how to adapt it, how to check it); the patch is a head start.

Patches are optional:

- **New recipes** get one whenever their PR changes files a site has. A recipe that's only instructions (configure a dashboard setting, say) has none.
- **The first 26 recipes** were written after their features were built, over commits that mix several features, so they have no clean diff. They stay prose only. Patching them later would mean making diffs that no commit ever had, which is guesswork the prose does better.

### Making one: `upgrades/make-patch.ts`

```bash
node upgrades/make-patch.ts 0027-some-feature            # diff from the merge base with origin/main to HEAD
node upgrades/make-patch.ts 0027-some-feature --from <rev> --to <rev>
```

It runs `git diff --full-index --binary <from> <to>`, leaving out:

- the template-only paths `init.ts` deletes (`TEMPLATE_ONLY_PATHS`), which includes the recipe itself;
- `AGENTS.md`, which has template-only blocks, and whose changes a recipe gives in its own **AGENTS.md** section;
- `pnpm-lock.yaml`, which never merges usefully: the recipe's **Steps** say which packages to add, and the site's package manager writes its own lockfile;
- the PR demo path files (`.env.pr-deploy.*`).

`--full-index` records the full hash of each file's before and after versions, which is what lets git merge three ways in a site that has those versions.

### Template-only blocks

`init.ts` also strips the template-only blocks out of the files it keeps (`TEMPLATE_MARKED_FILES`, such as `Base.astro`'s link to the recipes). A patch made from the template's files as they are would carry changes to those blocks into sites, and its context would include lines sites don't have.

Leaving out the hunks inside blocks isn't enough. The three-way merge's base would still be the template's file with its blocks, so a change next to a block conflicts with the site's deletion of it, and the conflict shows the agent the block again. Instead, `make-patch.ts` diffs trees in which each marked file is replaced by its stripped version (`siteVersion`), so the patch is the change as a site would see it, and starts from what the site has. A change only inside a block drops out of the patch entirely.

No commit has those stripped versions, so the site can't fetch the patch's base for a marked file. `apply-patch.ts` rebuilds it: it strips each version of the file in the template's history until one hashes to the patch's base, and writes that to the site's objects. `make-patch.ts --check` compares a PR's head the same way, stripped, so a template-only tweak after a patch is made doesn't make it stale.

### Keeping it in step: `make-patch.ts --check`

A patch made before the PR's last commit would be stale. A template-only workflow, `recipe-patches.yml`, runs `node upgrades/make-patch.ts --check` on each PR. For each patch the PR adds:

- every file it changes must be, in the PR's head commit, exactly the version the patch's `index` line says it ends at (or gone, if the patch deletes it). When two patches in one PR change the same file, the later recipe's must match;
- every file the PR changes outside the excluded paths must be in one of the patches it adds, so nothing a site would need is left out.

It checks only patches the PR adds. Patches already on `main` are append-only, like their recipes, and the files they touch keep changing after them.

### Applying one: `upgrades/apply-patch.ts`

Run from inside the site, with the template's checkout or clone:

```bash
node ../astroflare/upgrades/apply-patch.ts 0027-some-feature
```

It needs only Node 24 (which runs TypeScript itself) and git, so it works from a fresh clone of the template without `pnpm install`. It:

1. **Refuses to run on uncommitted changes,** since each recipe is one commit.
2. **Fetches the template's objects into the site** (`git fetch <template> HEAD`), so the site's repository has the before and after versions the patch names. Without them, git can't merge three ways and every file the site has changed fails. The histories stay unrelated: nothing is merged and no branch is made. If the template's clone is shallow, it unshallows it first, since the before versions are in older commits.
3. **Runs `git apply --3way`.** Each file applies cleanly, applies with conflict markers, or fails: a file the site has moved or deleted, or a deletion or rename of one it no longer has. `git apply` is all or nothing, so the script leaves out each file that failed (`--exclude`) and runs it again, until the rest applies.
4. **Reports** the files that applied cleanly, the ones with conflicts, the ones it left out, and any added lines that name the template's project name (`astroflare`), Workers subdomain (`tmercer`) or theme color (`#CC5500`), which `init.ts` replaced in the site with its own.

The agent then resolves the conflicts and makes the left-out changes by hand, using the recipe's **Steps** and **Adapting it** and the template conventions, maps the template's names to the site's, and goes on to the recipe's **Check** as before.

A site that applied an earlier recipe `applied-differently` will get conflicts in later patches that build on it. That's the case the agent is for, and the README says so.

### Why a patch file, and not cherry-picking commits

`git cherry-pick` works across unrelated histories too, so the agent could fetch the template and cherry-pick the feature's commits. But the recipe would have to name those commits, and it's written in the same PR as the feature, before the commits exist on `main` with the hashes they'll end up with. A PR can also have commits that aren't part of the feature (review fixes, a template-only tweak). A patch file sidesteps both, can be read in review, and shows the change even to an agent or person who can't apply it.

### Where it shows

- **`upgrades/README.md`:** "Upgrading a site" clones the template with its history (no `--depth 1`) and applies each recipe's patch before its steps; "Writing a recipe" says to make the patch and leave it alone once it's on `main`.
- **The recipes pages** link to a recipe's patch when it has one.
- **`upgrades/recipes.test.ts`** checks that every patch has a recipe and touches none of the excluded paths.

No site changes: sites run the template's copy of `apply-patch.ts`, so this needs no recipe of its own.

## Trying it out

A patch made from the commit that added the service worker (`0024-service-worker-offline`), applied to a clone of Scriptures of the Chosen, a site made from Astroflare that doesn't have that recipe yet:

- **Applied cleanly:** the five new files (the integration, the service worker, its routing and tests, the offline page).
- **Conflicts:** `astro.config.mjs` (two small ones), `Base.astro`, `README.md`, and `package.json`, which conflicts as a whole because the site indents with tabs and the template with spaces. The README tells the agent to take the site's side of a file like that and make the change by hand.
- **Left out:** `src/utils/isSitemapPage.ts` and its test, which the site doesn't have, since it built its sitemap differently (`0022-sitemap` is `applied-differently`).

So the patch wrote over half of the feature, and pointed at exactly the places where the site differs.
