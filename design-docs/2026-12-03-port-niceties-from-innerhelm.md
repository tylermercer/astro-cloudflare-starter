# Port niceties from Innerhelm

Innerhelm started from this starter and has since picked up improvements that any site built from Astroflare would want. This doc lists them, with where each one lives in Innerhelm and what porting it involves. Innerhelm-specific features (comments, Buttondown, Readwise, blogcast, i18n, Turnstile, D1) are left out.

Paths prefixed `innerhelm:` are in the sibling `../innerhelm` repo.

## CI and deploys

### 1. Split the workflow into PR deploy and production

Innerhelm has `pr-deploy.yml` and `prod.yml` (plus `preview.yml`, which we're leaving out). Astroflare has one `main.yml` with `if: github.event_name == ...` on each deploy step.

- **Source:** `innerhelm:.github/workflows/pr-deploy.yml`, `innerhelm:.github/workflows/prod.yml`
- **Port:**
  - `prod.yml`: push to `main`, `workflow_dispatch`, and the daily cron, which the README advertises as a feature but `main.yml` has commented out. Runs `pnpm test` before `pnpm build`, and deploys with `npx wrangler deploy --strict`.
  - `pr-deploy.yml`: `pull_request` (opened, synchronize). Runs tests, builds with `IS_PR_DEPLOY=true`, deploys a preview, and comments the URL on the PR. Keep both workflows' `paths-ignore` for `README.md` and `design-docs/**`.
  - Innerhelm deploys previews with `npx wrangler preview --name=<slug>` and sets `"preview_urls": true` and a `previews` block in `wrangler.jsonc`. Astroflare uses `wrangler versions upload --preview-alias`. Decide which to keep; `wrangler preview` lets previews get their own vars and bindings.
  - The PR comment also shows pipeline duration (a `start_time` step and a `duration` step). Cheap to bring along.
  - Innerhelm builds and deploys twice per PR ("staging" with `IS_PR_DEPLOY=true`, and "pre-prod" with it off). Optional; it only matters once there are feature flags (see item 8).
- **Watch out:** `scripts/init.ts` rewrites `./.github/workflows/main.yml` to strip the `if: github.repository == 'tylermercer/astro-cloudflare-starter'` guard. It has to handle both new files, and both need the guard. The README's "Daily builds" and "Commit hash logging" sections name `main.yml` and need updating.

### 2. PR deploy demo path

The PR comment links straight to the page that shows off the change, not just the site root.

- **Source:** `innerhelm:scripts/set-pr-demo-path.sh`, the `set-pr-demo-path` script in `innerhelm:package.json`, the `env_file` logic and `falti/dotenv-action` step in `pr-deploy.yml`, and the "PR Deploy Preview Path Configuration" section of `innerhelm:AGENTS.md`.
- **How it works:** `pnpm set-pr-demo-path /some/path/` deletes any `.env.pr-deploy*` and writes `.env.pr-deploy.<branch-slug>` with `PR_DEPLOY_DEMO_PATH`. Keying the file by branch means two PRs merged one after another don't conflict on the same file. The workflow loads the first `.env.pr-deploy.*` (falling back to `.env.pr-deploy`) and appends the path to the preview URL.
- **Port:** copy the script, the `package.json` entry, the workflow steps and the AGENTS.md section as is.

### 3. Prune the assets cache in CI

Innerhelm's lib submodule tracks when each cache entry was last used, and CI deletes entries unused for 30 days before saving the Actions cache, so OG images for deleted pages don't pile up forever.

- **Source:** `innerhelm:scripts/prune-assets-cache.ts`, `lib/cache/pruneFileSystemCache` (commit `fde5fdc` in `tylermercer/utils`), and the `pnpm prune-assets-cache` lines in both workflows.
- **Port:** bump the `lib` submodule (Astroflare is on `57ba7ba`, one commit behind), add the script and the CI step. Astroflare caches into `.cache`; either point the script there or rename the folder to match. Innerhelm's cache key is `assets-v2-`; bump ours too if the folder changes.
- Innerhelm's `.gitmodules` also sets `branch = main` on the submodule, so `git submodule update --remote` follows `main`.

## Markdown

### 4. Use Sätteri instead of remark

Innerhelm builds Markdown with `@astrojs/markdown-satteri` (and `satteri`) instead of `unified()` from `@astrojs/markdown-remark`.

- **Source:** `markdown.processor` in `innerhelm:astro.config.ts`, plugins in `innerhelm:src/plugins/satteri/`.
- **Port:** swap `@astrojs/markdown-remark` for `@astrojs/markdown-satteri` and `satteri`, with `features: { gfm: true, smartPunctuation: true }`. Smart punctuation turns `---` into an em dash, so `lib/plugins/remark/emdash.js` and the `unist-util-visit` dependency may be able to go; check that the output matches before deleting it. Update the "Markdown" bullet in AGENTS.md.
- **Worth copying with it:**
  - `auto-import.ts` (auto-imports components into MDX; would replace `lib/plugins/astro/mdx-auto-import.ts` if MDX is ever added) and `obsidian-comments.ts` are general purpose. The `mermaid.ts` plugin (build-time diagrams via Pele) is optional.
  - The AGENTS.md gotchas about Sätteri: tests need `// @vitest-environment node`, and nodes must be cloned with `JSON.parse(JSON.stringify(...))` because `structuredClone` throws.

## SEO and metadata

### 5. Schema.org structured data

- **Source:** `innerhelm:src/utils/schema.ts` (typed with `schema-dts`), rendered in `innerhelm:src/layouts/Base.astro` with `<Schema>` from `astro-seo-schema`.
- **Port:** a slimmer `src/utils/schema.ts` with `getWebSiteSchema`, `getBlogPostingSchema`/`getArticleSchema` and `getBreadcrumbSchema`, with the site name, URL and author coming from one config object that `init.ts` fills in rather than hardcoded. Add `schemaType` and `schemaHeadline` props to `Base.astro`, emitting `WebSite` on `/` by default. Add unit tests per AGENTS.md. Drop Innerhelm's `as any` on `associatedMedia`.

### 6. Fuller `<head>` in `Base.astro`

Astroflare's `Base.astro` hardcodes `<title>Astro Basics</title>` and has no description. Innerhelm's has:

- `title` and `description` props; canonical link; `og:*` and `twitter:*` tags; `theme-color`; `rel="manifest"`; and an RSS `alternate` link when there's a feed.
- `noindex` prop for pages like `/offline/`.
- A script that redirects `<name>.<account>.workers.dev` to the custom domain, so the workers.dev URL never gets indexed. Template it from `init.ts`, or skip it when there's no custom domain.
- `cleanPageUrl()` from `lib/` alongside `logCommitHash()`.

### 7. Smaller site files

- **`public/_headers`:** `Cache-Control: public, max-age=31536000, immutable` on `/_astro/*`.
- **`public/robots.txt`:** Innerhelm blocks AI crawlers (CCBot, GPTBot, Google-Extended, etc.). Ship as an opt-out default, or document it.
- **`public/site.webmanifest` and generated icons:** `@vite-pwa/assets-generator` with `pwa-assets.config.ts` generates the favicons, Apple touch icon and maskable icon from `favicon.svg` (`pnpm generate-pwa-assets`). The service worker below caches the manifest and favicon, so these go together.
- **`@astrojs/sitemap`.**

## Environments and flags

### 8. Environment helpers and feature flags

- **Source:** `innerhelm:src/utils/env.ts` (reads `astro:env/client`; exports `isLocalDev`, `isClaudeEnv`, `isPrDeploy`, `isPreviewEnv`, `isProduction`, `getAppMode`), `innerhelm:src/utils/buildEnv.ts` (the `process.env` version for `astro.config`), `innerhelm:src/featureFlagLevels.ts` and `innerhelm:src/featureFlags.ts` (`off` / `staging` / `production` levels).
- **Port:** declare `IS_PR_DEPLOY`, `CLAUDE_ENV` and `PUBLIC_COMMIT_HASH` in `env.schema` in `astro.config.mjs`, and copy the helpers with their tests (`buildEnv.test.ts` exists). Bring the AGENTS.md gotcha about using `buildEnv.ts` in the config and `env.ts` everywhere else, and the one about returning `[]` from `getStaticPaths()` for feature-gated routes.

### 9. `wrangler types` and type checking

- Innerhelm runs `wrangler types` before `dev`, `build`, `check` and `test` to generate `worker-configuration.d.ts` (gitignored), and has `pnpm check` (`astro check`).
- **Port:** add `@astrojs/check` and `typescript`, a `check` script, and `wrangler types &&` prefixes. Bump `compatibility_date` in `wrangler.jsonc` (still `2024-12-04`) and add `"$schema": "node_modules/wrangler/config-schema.json"` and `"observability": { "enabled": true }`.

## Offline reading

### 10. Service worker and offline page

- **Source:**
  - `innerhelm:src/integrations/service-worker.ts`: an Astro integration that bundles `src/service-worker.ts` with esbuild to `dist/sw.js` on build, and serves it from memory at `/sw.js` in dev.
  - `innerhelm:src/service-worker.ts`: precaches `/offline/`, the favicon and the manifest on install. HTML is network-first, written to a `pages` cache. Images, styles, scripts and fonts are cache-first. If the network fails, it serves the cached page, else `/offline/`.
  - `innerhelm:src/pages/offline.astro`: reads the `pages` cache, pulls each page's `<title>` from the first 10 KB of its body, and lists them as "pages you've visited before". The list is hidden with `:has(li)` until it has entries.
  - Registration at the bottom of `innerhelm:src/layouts/Base.astro`: registers `/sw.js` as a module on `load` and reloads once on `controllerchange`. In dev it instead unregisters any worker and clears its caches, because a worker would serve stale Vite bundles.
- **Port:**
  - Generalize the integration: Innerhelm hardcodes precaching `_astro/escaping-in-the-dinghy*` (the offline page's hero). Take a list of filename prefixes as an option instead, or drop the feature.
  - Rewrite the offline page with a generic message and no hero image, and remove its `// @ts-nocheck` by typing the script.
  - `esbuild` becomes a dev dependency (it's already in `vite.ssr.external`).
  - Consider versioning cache names or cleaning up old caches in `activate`; Innerhelm does neither, so the caches grow without limit.

## Agent tooling

### 11. Worktree script

- **Source:** `innerhelm:scripts/worktree.sh`, the `worktree` script in `innerhelm:package.json`, and the "Working in Git Worktrees" section of `innerhelm:AGENTS.md`.
- **How it works:** `pnpm worktree new <path> <branch> [<base>]` adds a worktree and sets it up; `pnpm worktree setup` sets up one made another way (such as by an agent tool). Setup symlinks the main checkout's untracked `.env*` and `.dev.vars`, initializes `lib` using the main checkout's copy as a reference, runs `pnpm install --frozen-lockfile --prefer-offline`, and copies (not links) the assets cache so parallel builds can't corrupt it.
- **Port:** copy it, changing `assets-cache` to whatever item 3 settles on.

### 12. Gitignore entries

Add to `.gitignore`:

```gitignore
# Claude-created worktrees
.claude/worktrees

# Logs and page snapshots from the Playwright MCP browser tool
.playwright-mcp/

# generated Worker types
worker-configuration.d.ts

# Local scratch notes (not committed)
scratch/

.env.local
```

### 13. Claude Code settings

- **Source:** `innerhelm:.claude/settings.json`: `permissions.deny` on `Read` for `.env`, `.env.local`, `.env.*.local`, `.env.production`, `.dev.vars` and similar, so agents can't read secrets. Port as is.
- `innerhelm:.claude/settings.local.json` sets `PLAYWRIGHT_MCP_ALLOWED_ORIGINS` to localhost and the site's preview hostnames. It's a local file, so mention it in the README rather than committing it.

### 14. `agent-build` and a fuller AGENTS.md

- Innerhelm has `pnpm agent-build` (`CLAUDE_ENV=true astro build`), which builds only a small sample of content so agents can check their changes quickly. Worth porting once Astroflare has a content collection; until then, keep the `CLAUDE_ENV` flag from item 8.
- AGENTS.md sections worth adapting: a directory overview (including `design-docs/`), "TypeScript and Code Conventions" (`undefined` over `null`, no `any`), "Verifying Work" (`pnpm check`, build, `pnpm test`), "Styles" (no `!important`, cascade layers, utility classes), "Working in Git Worktrees", "PR Deploy Preview Path Configuration", and a "Known Gotchas" list.

## Suggested order

1. Gitignore entries, `.claude/settings.json` and `lib` bump (items 12, 13, 3's submodule): trivial and independent.
2. Workflow split with the demo path and cache pruning (items 1–3), updating `init.ts` and the README together.
3. Environment helpers and `wrangler types`/`astro check` (items 8, 9), which later items depend on.
4. Sätteri (item 4).
5. `<head>`, schema and site files (items 5–7).
6. Service worker and offline page (item 10).
7. Worktree script and AGENTS.md (items 11, 14).
