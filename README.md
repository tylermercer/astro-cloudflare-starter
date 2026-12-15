# Astroflare

An opinionated starter for Astro on Cloudflare Workers, based on the setup I use for [Innerhelm](https://innerhelm.com), [Evelyn Escobar Art](https://evelynescobar.art), [my personal site](https://tylermercer.net), and other projects.

- Deploys to Cloudflare's global edge network using Workers
- Uses GitHub Actions to type check, test and deploy `main` to production, and to deploy a preview of each pull request
- Uses the [@astrojs/cloudflare](https://docs.astro.build/en/guides/integrations-guide/cloudflare/) adapter and Astro's new intelligent `static` build mode. This allows you to opt-in to SSR on a per-route basis by adding `export const prerender = false` to a route.
- Provides other niceties to speed up development, outlined [below](#features).

## Getting started

1.  **Use this repo as a template** by clicking the "Use this template" button at the top of the GitHub page.
2.  **Clone your new repository** to your local machine:
    ```bash
    git clone --recurse-submodules https://github.com/your-username/your-new-repo.git
    cd your-new-repo
    ```
    (If you cloned without `--recurse-submodules`, the init script checks out the `lib` submodule for you.)
3.  **Run the initialization script** and follow the instructions:
    ```bash
    bun ./scripts/init.ts
    ```

The script will handle installing dependencies (via `pnpm`), customizing your project name and theme, deploying the Worker once from your machine (logging you in to Cloudflare with `wrangler login` if needed), and setting up the necessary GitHub Secrets for automatic deployment to Cloudflare, with an API token scoped to that one Worker.

## Features

### Core folder aliases

The folders in `src` have aliases that make it easy to reference their contents. Instead of needing to import (for example) `../../../utils/foobar.ts` to pull a utility function into a route, you can import `@utils/foobar.ts`, from anywhere in your project.

Aliases are configured for the following directories:

- `assets` - Image and other media files
- `content` - Your Astro Content Collections
- `components` - Reusable components
- `layouts` - Astro layouts
- `pages` - Astro routes
- `utils` - Other utilities. I keep utility functions in this folder, each with their own file.

### Deploys

`.github/workflows/prod.yml` type checks, tests, builds and deploys each push to `main`. `.github/workflows/pr-deploy.yml` does the same for each pull request, but deploys it as a [Workers Preview](https://developers.cloudflare.com/workers/configuration/previews/) and comments its URL on the PR. PR builds have `IS_PR_DEPLOY=true`, so features behind `staging` feature flags are on in them.

Workers Previews (`wrangler preview`) were in private beta when this was written. If your account can't use them yet, deploy PRs with `pnpm exec varlock-wrangler versions upload --preview-alias <branch-slug>` instead, which needs an API token that can read the account's workers.dev subdomain.

### Environment variables and secrets

[Varlock](https://varlock.dev) checks the site's environment variables against `.env.schema`, which lists each one with its type, whether it's required and whether it's a secret. Code reads them with `import { ENV } from 'varlock/env'`. Put your own values, including secrets, in `.env.local` (git-ignored), not in `.dev.vars`, which Varlock replaces, and declare each one in `.env.schema`: Varlock treats a key it doesn't know as a secret. Deploys run through `varlock-wrangler`, which uploads the variables to the Worker, secrets as Cloudflare secrets. Run `pnpm exec varlock load` to see whether everything's set.

### Daily builds (off by default)

To rebuild and deploy the site every day at 15:00 UTC, uncomment the `schedule` trigger in `.github/workflows/prod.yml`. This lets you schedule posts, by leaving posts dated in the future out of each build.

### Commit hash logging

`@layouts/Base.astro` invokes the utility function `logCommitHash` (from `@utils`) to log the current build's commit hash on page load. This hash is provided by the deployment pipeline.

**To remove:** Delete `src/utils/logCommitHash.ts`, remove the script tag from `src/layouts/Base.astro`, and delete `PUBLIC_COMMIT_HASH` from `.env.schema` and from the workflows in `.github/workflows/`.

### Fonts without layout shift

The site uses [Figtree](https://fonts.google.com/specimen/Figtree), self-hosted with [Fontsource](https://fontsource.org). [Fontaine](https://github.com/unjs/fontaine) sizes a local fallback font to match it, so text doesn't jump when the web font loads.

**To change the font:** install another Fontsource package, import it in `src/layouts/Base.astro`, and update `--font-body` and `--font-heading` in `src/styles/theme.scss`, keeping the `"<family> fallback"` entry after each font.

### A dev address of its own

`pnpm dev` prints an address like `http://astroflare.localhost:4321/` as well as `localhost`. Browsers send any `*.localhost` name to your machine, and keep each name's cookies and storage separate, so this site's don't mix with those of other projects you run on the same port.

### Offline reading

A service worker (`src/service-worker.ts`) keeps every page a reader opens, so it still opens without a connection, and shows an offline page listing those pages when a page isn't saved. It's off in `pnpm dev`.

**To remove:** delete `src/service-worker.ts`, `src/integrations/serviceWorker.ts`, `src/utils/serviceWorkerRouting.ts` (and its test) and `src/pages/offline.astro`; remove the integration from `astro.config.ts` and `/offline` from `src/utils/isSitemapPage.ts`; and in `src/layouts/Base.astro`, keep only the script that unregisters the worker, outside the `isLocalDev` check, so readers' browsers drop it.
