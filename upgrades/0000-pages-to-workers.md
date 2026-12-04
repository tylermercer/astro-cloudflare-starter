---
id: 0000-pages-to-workers
title: Deploy to Cloudflare Workers instead of Cloudflare Pages
added: 2026-12-04
requires: []
assumes: [astro, cloudflare-pages]
opt-in: false
---

## What and why

Astroflare deploys to Cloudflare Workers, as a Worker with [static assets](https://developers.cloudflare.com/workers/static-assets/). Sites made before it, or from older versions of the same setup, deploy to Cloudflare Pages. Cloudflare now recommends Workers for new projects and puts new features there (Workers Previews, Workers Logs, Durable Objects alongside the site), and every later recipe that assumes `cloudflare-workers` needs this one first. That's why it's numbered 0000: on a Pages site, apply it before any other.

Static pages, `_redirects` and `_headers` work the same on Workers (one small difference: a page requested without its trailing slash redirects with 307 rather than Pages' 308). What changes:

- **`wrangler.jsonc`** describes a Worker (`assets.directory`) instead of a Pages project (`pages_build_output_dir`).
- **Missing pages:** Pages guesses from the files whether to serve `404.html` for them. Workers doesn't guess: without `assets.not_found_handling`, a missing page gets an empty 404.
- **Deploys** use `wrangler deploy` for production and `wrangler versions upload --preview-alias` for pull requests, instead of `wrangler pages deploy --branch`. Preview URLs move from `<branch>.<project>.pages.dev` to `<alias>-<worker>.<account-subdomain>.workers.dev`. (`0010-production-workflow` and `0011-pr-deploy-workflow` later split these into two workflows and move PRs to Workers Previews.)
- **The custom domain** moves from the Pages project to the Worker. That's a change in the Cloudflare dashboard, which the person makes after checking the new Worker works.

This recipe moves the site as it is: it doesn't upgrade Astro or the adapter (`0015-upgrade-to-astro-7-4` does), and leaves the rest of `wrangler.jsonc` to `0005-wrangler-config-refresh`. Cloudflare's own guide, which this follows, is [Migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/).

## Already has it?

The site's wrangler config (`wrangler.jsonc`, `wrangler.json` or `wrangler.toml`) has an `assets` section (or a `main` script) and no `pages_build_output_dir`, and the site deploys with `wrangler deploy` or Workers Builds, not `wrangler pages deploy` or the Pages Git integration. Every site made from Astroflare does: record `applied`. A site that has moved to Workers its own way: record `applied` too, unless it deploys differently enough that the workflow recipes (`0010`, `0011`) won't fit, in which case record `applied-differently` and say how. A site on neither Pages nor Workers can't use this recipe or the ones after it that assume `cloudflare-workers`.

## Reference files

- `wrangler.jsonc`: the template's Worker config. This recipe adds `name`, `assets.directory`, `assets.not_found_handling` and `compatibility_date`, and, for a site with server-rendered routes, `main`, `assets.binding` and `compatibility_flags`. It also adds `preview_urls`, which `0011-pr-deploy-workflow` would otherwise add, because pull request previews need it from the start. The other keys come from later recipes: `$schema` and `observability` (`0005-wrangler-config-refresh`).
- `astro.config.mjs`: the `cloudflare()` adapter, which targets Workers from adapter 13 (Astro 6) on.
- `src/pages/404.astro`: the not-found page `not_found_handling` serves.
- `.gitignore`: ignores `.wrangler/`, wrangler's local state.

## Steps

### In the repository

1. **Find out how the site deploys now.** Read its wrangler config, `package.json` scripts, `.github/workflows/`, and the `@astrojs/cloudflare` version (`pnpm list @astrojs/cloudflare astro wrangler`). Note:
   - whether the Astro config uses the adapter (it may be installed but commented out), and whether any route has `export const prerender = false` (server-rendered routes);
   - anything that only Pages runs: a `functions/` folder (Pages Functions), `public/_routes.json`, or a `_worker.js`;
   - whether a workflow deploys with `wrangler pages deploy`, or the site has no deploy workflow (the Pages Git integration builds it; see Adapting it).
2. **Replace the Pages config with a Worker config.** Write `wrangler.jsonc` (delete `wrangler.toml` if that's what the site had, so there's one config) with:
   - `name`: the Pages project's name, so the Worker's workers.dev URL is predictable. Worker names allow lowercase letters, digits and dashes, up to 63 characters.
   - `assets.directory`: what `pages_build_output_dir` was (usually `./dist`).
   - `assets.not_found_handling`: `"404-page"` if the site has a `src/pages/404.astro` or `404.md` (it builds `dist/404.html`), with the template's comment. If it has neither, Pages was serving every unknown path the home page, as for a single-page app: ask the person whether to add a 404 page (copy `src/pages/404.astro`, fitted to the site's layout) or keep that behavior with `"single-page-application"`.
   - `compatibility_date`: keep the site's. `0005-wrangler-config-refresh` moves it forward.
   - `"preview_urls": true`, with the template's comment changed to say pull requests get preview URLs from `wrangler versions upload --preview-alias`. Leaving it out lets Cloudflare decide, and once the Worker has a custom domain (see the person's step 4) preview URLs go off with workers.dev.
   - `vars`: carry them over. Leave out `limits` unless the site has server-rendered routes; it only applies to the Worker's script, and the template has none.
   - Any bindings (KV, D1, R2) from the Pages config, unchanged. Bindings set in the Pages dashboard rather than the config don't carry over: ask the person for them and add them here.
3. **Point the Worker at the adapter's script, if the site has server-rendered routes.** A purely static site needs no `main`: the Worker serves only assets, and every page is prerendered. Otherwise:
   - **Adapter 13 or later (Astro 6+):** set `"main": "@astrojs/cloudflare/entrypoints/server"`, `"assets": { ..., "binding": "ASSETS" }` and `"compatibility_flags": ["nodejs_compat"]`, as the template does.
   - **Adapter 12 (Astro 5):** it builds a Pages-style `dist/_worker.js/`. Set `"main": "./dist/_worker.js/index.js"`, `"assets": { ..., "binding": "ASSETS" }` and `"compatibility_flags": ["nodejs_compat"]`.

   With adapter 12 in the Astro config (`adapter: cloudflare()`), the build writes `dist/_worker.js/` and `dist/_routes.json` whether or not the site has server-rendered routes, and Workers uploads everything in `assets.directory`, so add `public/.assetsignore` listing `_worker.js` and `_routes.json`. Without it, the server code would be downloadable as a static file. A site with the adapter installed but not in its config builds neither, and needs no `.assetsignore`.
4. **Move anything only Pages ran.** A `functions/` folder doesn't run on Workers: port each function to an Astro endpoint (`src/pages/api/<name>.ts` with `prerender = false`), which needs the adapter, or, if there are many, ask the person before following Cloudflare's guide to compile them with `wrangler pages functions build`. Delete `public/_routes.json` once nothing needs it. `_redirects` and `_headers` stay as they are, in `public/`.
5. **Change the deploy commands.** In the workflow that deploys the site (often one `main.yml` for `main` and pull requests), replace the `wrangler pages deploy --branch=...` step with these two. Keep the old step's own conditions (such as `steps.build_site.outputs.result == 'built'`), joined to each `if` with `&&`, and give the pull request step an `id` (`deploy_preview`):

   ```yaml
   - name: Deploy to Cloudflare Workers (main)
     if: github.event_name != 'pull_request'
     run: pnpm exec wrangler deploy
     env:
       CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
       CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}

   - name: Deploy to Cloudflare Workers (pull request)
     if: github.event_name == 'pull_request'
     run: pnpm exec wrangler versions upload --preview-alias=${{ steps.extract_vars.outputs.slugified_branch }}
     env:
       CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
       CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
   ```

   Keep the step that slugifies the branch name; if the workflow has none, add one. A preview alias has to be lowercase letters, digits and dashes, and `<alias>-<worker name>` has to fit in a 63-character DNS label, so truncate the slug to fit (the 28 characters older workflows use is fine for a short Worker name) and update the comment there that mentions the Pages subdomain. In the PR comment, change "Cloudflare Pages" to "Cloudflare Workers" and the preview URL to `https://<alias>-<worker name>.<account subdomain>.workers.dev`. Ask the person for the account's workers.dev subdomain (the dashboard shows it under **Workers & Pages**, and `wrangler deploy` prints it), or leave it as a placeholder and say so. Run the comment step only when the preview uploaded (`if: steps.deploy_preview.outcome == 'success'`), and update any other step that refers to the old deploy step's `id`.

   Rename the workflow from "Deploy to Cloudflare Pages" to "Deploy to Cloudflare Workers", and change any other Pages wording in it.
6. **Update the scripts and docs.** Replace `wrangler pages dev` with `wrangler dev` and `wrangler pages deploy` with `wrangler deploy` in `package.json`. Add `.wrangler/` to `.gitignore` if it isn't there. Update the README and AGENTS.md where they say the site deploys to Pages, or link to `pages.dev` URLs.
7. **Search for what's left:** `grep -rn "pages.dev\|pages deploy\|pages dev\|pages_build_output_dir\|Cloudflare Pages" --exclude-dir=node_modules --exclude-dir=dist .` should find nothing the site still uses. Links to `<project>.pages.dev` in content or redirects (including account-level Bulk Redirects the person manages) will keep working only as long as the Pages project exists: list them for the person.

### In Cloudflare (the person)

These change the live site, so the agent doesn't do them unless the person asks. List them for the person at the end, in this order:

1. **Give the API token Workers permissions.** A token made for Pages has only **Cloudflare Pages: Edit**. Edit the token in the `CLOUDFLARE_API_TOKEN` secret to add **Account > Workers Scripts: Edit**. The secret's value doesn't change. It has to be an account API token, not one scoped to a single Worker: `wrangler versions upload --preview-alias` looks up the account's workers.dev subdomain, which a Worker-scoped token can't. (`0011-pr-deploy-workflow` later moves pull requests to `wrangler preview`, which works with either.)
2. **Create the Worker before the first pull request deploys.** `wrangler versions upload` needs a Worker that exists. Either run `pnpm build`, any post-build steps the workflow runs, and `pnpm exec wrangler deploy` once from the branch (it deploys only to the workers.dev URL, so the live site isn't affected), or merge the change and let `main` deploy first. Check the site at its workers.dev URL: pages, the 404 page, redirects and headers.
3. **Move the custom domain**, as in Cloudflare's [Migrate a live custom domain](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/#migrate-a-live-custom-domain). Write down the Pages project's custom domains and their DNS records first, to roll back to. In **DNS > Records**, delete the `CNAME` pointing at `<project>.pages.dev`; remove the domain from the Pages project (**Custom domains**); and straight away, on the Worker, **Settings > Domains & Routes > Add > Custom domain**. The site can be unreachable for a minute in between. Workers can only use domains whose DNS is on Cloudflare.
4. **Record the domain in `wrangler.jsonc`**, so the config shows where the site is served, with a `routes` entry for each custom domain: `{ "pattern": "example.com", "zone_name": "example.com", "custom_domain": true }`. A hostname with its own DNS records (a `www` that redirects, say) can't be a custom domain: leave it out, and comment why. Once `routes` is set, wrangler turns the workers.dev URL off unless the config says `"workers_dev": true`; that's fine for production, but check afterwards that a pull request still gets a working preview URL, and if it doesn't, add `"workers_dev": true`. If the deploy then fails with an authorization error, the token needs permissions on the domain's zone as well: **Zone > Workers Routes: Edit**, and **Zone > DNS: Edit** for custom domains.
5. **Move dashboard settings the Pages project had:** environment variables and secrets used by server-rendered routes (`npx wrangler secret put <NAME>`; build-time variables are in the workflow and don't move), and Web Analytics, if it was turned on in the Pages project (add it to the domain under **Analytics & Logs > Web Analytics** instead).
6. **Delete the Pages project** once the Worker has served the domain for a while, from the dashboard or with `npx wrangler pages project delete <project>`. This can't be undone, and `pages.dev` links stop working.

## Adapting it

- **The Pages Git integration builds the site** (no workflow runs `wrangler pages deploy`): there's nothing to change in step 5. If the site uses GitHub Actions, or the person wants it to, apply `0010-production-workflow` and `0011-pr-deploy-workflow` right after this recipe, creating `prod.yml` and `pr-deploy.yml` from the template's where those recipes say to change the site's `main.yml`, since there's none. Otherwise, the person connects the Worker to the repository with [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) in the dashboard. Either way, the person turns off automatic deployments in the Pages project (**Settings > Builds**), so Pages stops building every push, and moves the Pages build's environment variables to the new build.
- **The site uses npm or yarn:** use its runner in place of `pnpm exec` (`npx wrangler deploy`).
- **Other CI:** the deploy commands are the same, `wrangler deploy` for production and `wrangler versions upload --preview-alias <alias>` for branches.
- **No Pages wrangler config** (the project was set up in the dashboard): read the build output directory from the build command or Astro's `outDir` (default `dist`), and ask the person for the project's name.
- **The site's Astro is older than the template's:** leave it. Server-rendered code that reads bindings (`Astro.locals.runtime.env` on adapter 12) works the same on Workers; the upgrade recipes change it.

## Check

1. Build as the deploy workflow does: `pnpm build`, then any post-build steps it runs (scripts that delete files from `dist/`, say). Then `npx wrangler deploy --dry-run` succeeds without a login: it reads the config and bundles the Worker without uploading. It doesn't check the assets, though: no file in `dist/` may be over 25 MiB (`find dist -type f -size +25M` prints nothing), which `wrangler dev` and a real deploy enforce. With adapter 12 in use, `dist/.assetsignore` lists `_worker.js` and `_routes.json`.
2. `npx wrangler dev` (after the same build), then:
   - `curl -i localhost:8787/` returns 200 with the home page;
   - `curl -i localhost:8787/no-such-page/` returns 404 with the 404 page's HTML (or, for `single-page-application`, 200 with the home page);
   - a rule from `public/_redirects` (if any) returns its status and `Location`, and a path in `public/_headers` (if any) has its headers;
   - a server-rendered route (if any) responds.
3. The workflow parses: `python3 -c "import yaml; yaml.safe_load(open('.github/workflows/<file>.yml'))"` (or `actionlint`, if installed).
4. The search in step 7 finds nothing still in use.
5. After the person's steps: the custom domain serves the site from the Worker (its **Metrics** in the dashboard show the requests), and a pull request gets a working preview URL.

## AGENTS.md

Nothing new. Replace any mention of Cloudflare Pages (deploying to Pages, `pages.dev` preview URLs, `wrangler pages`) with Workers, as step 6 says.
