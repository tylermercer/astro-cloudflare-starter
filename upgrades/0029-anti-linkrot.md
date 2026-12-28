---
id: 0029-anti-linkrot
title: Fail the build when a page disappears without a redirect
added: 2026-12-07
requires: [0008-environment-helpers, 0022-sitemap]
assumes: [astro]
opt-in: false
---

## What and why

Removing or renaming a page breaks every link to it from elsewhere: other sites, search results, bookmarks. The anti-linkrot integration catches this at build time. After each build it fetches production's sitemap (`sitemap-index.xml` at `site`) and fails the build if any page in it is in neither the new sitemap nor a redirect (`public/_redirects`, or `redirects` in the Astro config). Production is the truth: it's what links point at, and it's the same for every branch, machine and kind of build, so nothing is saved between builds.

Only pages production lists are checked, so a build that lists more (drafts in a preview, pages behind `staging` flags) passes. So does a page the build still has but no longer lists (made `noindex`, or filtered out in `isSitemapPage`): it's still served, at `<path>/index.html` or `<path>.html` in the build output. A page that becomes server-rendered (`prerender = false`) has no such file, so it fails the check unless it's in the sitemap (through `@astrojs/sitemap`'s `customPages`).

When production has no sitemap (a 404, as before the first deploy, including at an undeployed workers.dev URL), the build warns that nothing was checked, and passes. When production's sitemap can't be read for any other reason (no network, bot protection or a login answering 403, a server error, a 200 that isn't a sitemap, or an index listing sitemaps only on other origins), CI builds fail, since CI should always reach production. Local and agent builds, which may be offline, warn and pass. The integration's `strict` option comes from `isStrictLinkCheckBuild` in `src/utils/buildEnv.ts`: true when `CI` is set (as GitHub Actions always does), except for an agent's build (`CLAUDE_ENV`), and except when `ANTI_LINKROT_STRICT` is `false`. The workflows pass that from a repository variable, so setting it lets deploys through while production's sitemap is down (an outage, a broken Worker), without a commit; it should be deleted afterwards.

An index fetched from `site` that redirects to another origin (`example.com` to `www.example.com`) is fine: sitemaps it lists on either origin count.

A build of a branch names pages added to production since the branch was made, until it's rebased. A pull request's CI build is of GitHub's merge with `main` as of the last push, and re-running the workflow reuses that merge, so the fix there is to rebase onto `origin/main` and push again. A redirected path is protected only until the redirect is deployed: production's sitemap then no longer lists the old path, so deleting the redirect later isn't caught. Old redirects should stay.

Paths are compared without the domain, decoded (`/café/`). A page that only gains or loses its trailing slash isn't counted as missing, since Workers static assets redirect between the two by default. Sources in `_redirects` are matched exactly, with `*` splats and `:name` placeholders; rules whose status isn't a redirect (3xx), such as a `200` rewrite or a `404`, don't count, since they send old links nowhere. A plain sitemap (`<urlset>`, no index) is read as it is.

## Already has it?

The site has it if a build or CI step fails when a page that production (or an earlier build) lists has neither a page in the new build nor a redirect. Record `applied-differently` if that step compares something other than the sitemap (such as a list of built HTML files), and say what it compares. Link checkers (such as lychee) don't count: they find broken links on the site, not removed pages. A site with no sitemap needs `0022-sitemap` first.

## Reference files

- `src/integrations/antiLinkrot.ts` and its test
- `astro.config.ts` (`astro.config.mjs` on some sites): `antiLinkrot({ strict: isStrictLinkCheckBuild() })` in `integrations`, after `sitemap()`
- `src/utils/buildEnv.ts` and its test: `isCiBuild` and `isStrictLinkCheckBuild`
- `.github/workflows/prod.yml` and `pr-deploy.yml`: `ANTI_LINKROT_STRICT` on the "Build site" step
- AGENTS.md: "Removing or Moving Pages (Anti-Linkrot)"

## Steps

1. Copy `src/integrations/antiLinkrot.ts` and its test.
2. Add `isCiBuild` and `isStrictLinkCheckBuild` to the site's `src/utils/buildEnv.ts`, with their tests. If the site has no `buildEnv.ts`, write the same check in the config instead: `const strict = Boolean(process.env.CI && process.env.CI !== 'false') && !process.env.CLAUDE_ENV && process.env.ANTI_LINKROT_STRICT !== 'false'`. Add `antiLinkrot({ strict: isStrictLinkCheckBuild() })` to `integrations` in the Astro config, directly after `sitemap()`. Astro runs the integrations' `astro:build:done` hooks in order, and this one reads the sitemap `sitemap()` writes then.
3. Add `ANTI_LINKROT_STRICT: ${{ vars.ANTI_LINKROT_STRICT }}` to the `env` of every workflow step that runs the build, with the template's comment saying what it's for. An unset repository variable is an empty string, which leaves builds strict.
4. If the site has builds that leave content out on purpose (an agent build of one post per language, a fast preview of a few pages), leave the integration out of `integrations` for them, such as `...(isPartialBuild ? [] : [antiLinkrot({ strict: isStrictLinkCheckBuild() })])`: checked against production, they would always fail.
5. Check that production's sitemap is reachable at `site`: `curl -sIL <site><base>/<index name>` (by default `<site>/sitemap-index.xml`) ends in 200. A redirect on the way, such as to `www`, is fine; the integration follows it.
   - **A 404** means production has no sitemap there yet (`0022-sitemap` is applied in this run, or the site hasn't deployed): go on. Builds warn until a deploy serves it. The same happens if this run renames the sitemap (`sitemapIndex` names it in the build and on production alike): nothing is checked until the renamed one is deployed. Say so.
   - **A 200 that isn't XML** (`curl -sL <url> | head -c 200` shows HTML: production answers unknown paths with a page) makes CI builds fail with "isn't a sitemap" until a deploy serves the sitemap. Tell the person; if they want the pull request to pass before then, set the `ANTI_LINKROT_STRICT` repository variable to `false` until the deploy, and delete it after.

   `site` only needs to serve production's sitemap: if it's the workers.dev URL and that still serves the site, leave it, even if the site also has a custom domain. Don't change `site` for this recipe (it also sets every canonical, Open Graph and sitemap URL); if it points somewhere that doesn't serve production, ask the person.

6. Run `pnpm build`. If it fails, production lists pages the site's code no longer has: pages removed before this recipe without a redirect, or added on another branch. Show the person the list, and add redirects for the ones they confirm were removed. A page they want gone with no replacement still gets one, to its nearest page (its listing, or `/`): Workers' `_redirects` can't answer 410. For pages production has that no branch the site keeps has (it was deployed from a branch that never merged), ask the person where they came from before adding anything. If it warns that it couldn't read production's sitemap, nothing was checked: say so, with the reason it gives.

   If the list is most of a content collection, or the build also logged that content couldn't be loaded (say, a CMS token missing from `.env` in a fresh worktree or sandbox), the build is incomplete, not missing pages: don't add redirects. Get the build working, or treat it as a partial build under step 4.

## Adapting it

- **The sitemap has another name** than `sitemap-index.xml` (`@astrojs/sitemap` with a custom `filenameBase`, or a plain `sitemap.xml` from another generator or the site's own endpoint): pass its file name as `sitemapIndex`. An index or a plain sitemap both work. A sitemap that's server-rendered (`prerender = false`) isn't in the build output, so the build fails saying it can't read it: prerender it, or record the recipe `declined`.
- **A catch-all redirect** (`/*` or `/[...slug]` with a 3xx status, such as one moving a whole section or domain) counts every path under it as redirected, so the check never fails there. Tell the person, or narrow the rule.
- **`site` doesn't serve production** (it's set per environment, say to a preview's URL): pass production's sitemap index URL as `productionSitemap`. It must be on the same origin as the URLs production's index lists, or the build reports that the index "lists no sitemaps on" that origin, and checks nothing (and fails, in CI). The build's own sitemap is still read from the build output.
- **The site sets `base`:** sitemaps are read from the build output with the base stripped from their paths, page paths keep it, and routes in the Astro config's `redirects` get it added. With the Cloudflare adapter, check after a build that `_redirects` is where the integration reads it (`dir` in `astro:build:done`, which is `dist/client`), and that a rule there makes the check pass.
- **Production is behind authentication** (Cloudflare Access, basic auth) **or bot protection** (Bot Fight Mode, a WAF challenge) that blocks CI's requests: CI builds fail, saying production answered with an error (such as `HTTP 403`). Exempt the sitemap files from the protection. If that isn't possible, pass `strict: false` and tell the person the check won't run in CI.
- **CI doesn't set `CI`** (GitHub Actions always does; check other CI, such as Cloudflare's Workers Builds): set it in the build's environment, or make `isStrictLinkCheckBuild` read a variable the CI does set. Put `ANTI_LINKROT_STRICT` in that CI's settings rather than a workflow.
- **Agents build inside CI** (an agent running in GitHub Actions, such as `claude-code-action` or the Copilot coding agent, often behind a firewall): they have `CI` set, so their builds are strict and fail when production is blocked. Have them build with `CLAUDE_ENV=true` (the template's agent builds do), which isn't strict, or allow the site's domain in their firewall.
- **Production's sitemap is down and a fix has to deploy** (a 5xx, a broken Worker): set the `ANTI_LINKROT_STRICT` repository variable to `false`, deploy, and delete the variable. Don't remove the integration, or set `CI` to false, which other tools read.
- **Redirects live somewhere else**, such as in middleware, a Worker or the Cloudflare dashboard's Bulk Redirects: the integration can't see them. Mirror them in `_redirects` if the host reads that file, or add the old paths to the Astro config's `redirects`.
- **Not deployed to Cloudflare:** Netlify's `_redirects` has the same format. For other hosts, parse their redirect config (such as `vercel.json`'s `redirects`) in place of `parseRedirectsFile`, and change the hint in the integration's error message to where the site's redirects go. Check whether the host redirects between `/page` and `/page/`; if it doesn't, compare paths exactly in `findMissingPaths`. The same goes for a Worker whose `assets.html_handling` in `wrangler.jsonc` isn't the default.

## Check

`pnpm check` (or the site's type check) passes. `pnpm test` passes, and `pnpm exec vitest run antiLinkrot buildEnv` runs the new tests: it reports 2 test files (1 if the site has no `buildEnv.ts` and used step 2's inline check), or fails with "No test files found" if the Vitest config's `test.include` leaves it out (add `src/integrations/**`).

Once production serves a sitemap, `pnpm build` logs `[anti-linkrot] All N pages in production's sitemap are still listed or redirected`, where N is the number of pages production's sitemaps list: `curl -sL <site>/sitemap-0.xml | grep -o '<loc>' | wc -l`, summed over every sitemap the index lists on the index's final origin (after redirects). Before the first deploy, it warns that there's no sitemap there. `CI=true pnpm build` does the same, without failing.

Confirm the build is strict in CI: pass `productionSitemap: 'https://example.invalid/sitemap-index.xml'` to the integration for a moment. `pnpm build` warns that it couldn't reach it, `CI=true pnpm build` fails saying the build is strict, and `CI=true ANTI_LINKROT_STRICT=false pnpm build` warns again. Then remove the option.

Then move a page that production lists out of `src/pages` (or its content collection) and build again: the build fails, naming its path. (If it passes, a redirect rule matches that path: find it in `_redirects` or `redirects`.) Add a rule for that path to `public/_redirects` and the build passes. Move the page back, and remove the rule (or delete `public/_redirects` if this created it). If step 4 left the integration out of a build, run that build and confirm its log has no `[anti-linkrot]` line.

If the build warns that it couldn't read production's sitemap (no network, or no deploy with a sitemap yet, as when `0022-sitemap` is applied in the same run), or `CI=true pnpm build` fails for that reason without network, the failure test can't run, and the unit tests are the only check. Record the recipe `applied`, say the failure test wasn't run and why, and tell the person to run it, or to check a CI build's log for the warning, after the next deploy.

On the pull request's CI build, find the `[anti-linkrot]` line in the build log: it says `All N pages…`, or, before the first deploy, that there's no sitemap. If CI warns that production's sitemap couldn't be read, CI isn't strict (see "CI doesn't set `CI`"); if it fails, CI is blocked (see the bot protection bullet). Tell the person to look again after the first deploy that serves a sitemap.

If the site had no `public/_redirects` before, tell the person to check the first redirect they add there on a deploy (`curl -I <url>/old-path/` returns the rule's status and `Location`): the host may not read the file, for example for a Worker with `run_worker_first`.

## AGENTS.md

Add, near the section on page metadata or the sitemap, using the site's Astro config file name and redirects file, and naming any builds the site leaves the check out of:

```markdown
## Removing or Moving Pages (Anti-Linkrot)

`src/integrations/antiLinkrot.ts` fails the build when a page in production's sitemap (fetched from `site`) is in neither the new sitemap nor a redirect, so links to it from elsewhere don't break. When you remove or move a page, add a rule for its old path to `public/_redirects` (`/old-path/ /new-path/ 301`; sources match exactly, so keep the trailing slash the sitemap had; a `200` rewrite or `404` doesn't count), or to `redirects` in `astro.config.ts`. A page gone with no replacement is redirected to its nearest page (its listing, or `/`). Keep old redirects: once one is deployed, production's sitemap no longer lists the old path, so removing the redirect later isn't caught.

Never redirect a page that still exists: one that's still built but left the sitemap (`noindex`) passes, and one made server-rendered (`prerender = false`) belongs in the sitemap through `customPages` in the `sitemap()` options. If the build names pages added to `main` since this branch was made, run `git fetch` and rebase onto `origin/main`, then push again (re-running a pull request's workflow rebuilds the same merge). When production has no sitemap yet, the build warns that nothing was checked. When it can't be read otherwise, CI builds fail (production should be reachable from CI) and local and agent (`CLAUDE_ENV`) builds warn. A build that fails because production's sitemap couldn't be read isn't missing pages: don't add redirects or change `site`; say why it couldn't be read. To deploy while production's sitemap is down, set the `ANTI_LINKROT_STRICT` repository variable to `false`, and delete it afterwards. A build that leaves content out on purpose must leave the integration out, or it always fails.
```
