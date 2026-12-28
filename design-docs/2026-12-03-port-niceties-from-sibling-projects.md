# Port niceties from sibling projects

Several sites started from this starter and have since picked up improvements that any site built from Astroflare would want. This doc lists them, names the best project to copy each one from, and says what porting involves. Site-specific features (comments, newsletters, Readwise, blogcast, i18n, Turnstile, D1, recipe import, scripture data) are left out.

**Status (2026-12-03):** every item except `agent-build` is built, one upgrade recipe per branch (`recipes/0001-*` to `recipes/0026-*`; see the planned recipes table in `2026-12-03-upgrade-recipes.md`). Where the build differs from this list:

- **Sätteri (item 5):** the template uses Sätteri's own smart punctuation (`--` becomes an en dash, `---` an em dash) rather than the personal website's `em-dashes` plugin; recipe `0016` gives the plugin to sites whose content uses `--` for an em dash. It needed Astro 7.4 first, which is recipe `0015`.
- **Dev hostname (item 10):** `vite.server.hostname`, as the personal website and Scriptures of the Chosen set it, isn't a Vite option and does nothing; `*.localhost` works without it. Astro's `server.host` would bind to the name and fail where the resolver doesn't know `*.localhost`. The template instead prints the named address from a small integration (recipe `0023`).
- **`wrangler types`:** generated without the Workers runtime types (`--include-runtime=false`), whose globals break DOM code such as `element.append()` (recipe `0007`).

Paths are prefixed with the sibling repo they're in:

| Prefix        | Repo                            |
| ------------- | ------------------------------- |
| `innerhelm:`  | `../innerhelm`                  |
| `personal:`   | `../personal-website`           |
| `recipes:`    | `../mercer-family-recipes-site` |
| `quickshare:` | `../quickshare-durable-objects` |
| `sotc:`       | `../scriptures-of-the-chosen`   |

The personal website has already ported most of Innerhelm's improvements, fixing several of their problems along the way, so it's often the better source.

## CI and deploys

### 1. Split the workflow into PR deploy and production

Astroflare has one `main.yml` with `if: github.event_name == ...` on each deploy step. Innerhelm and the personal website have `pr-deploy.yml` and `prod.yml` (plus `preview.yml`, which we're leaving out).

- **Best source:** `personal:.github/workflows/pr-deploy.yml` and `prod.yml`, which add the following to Innerhelm's versions:
  - `concurrency` keyed on the PR number with `cancel-in-progress`, so a new push cancels the old deploy.
  - Triggers on `reopened` as well as `opened` and `synchronize`.
  - Reports the PR's head commit (`github.event.pull_request.head.sha`). Astroflare's `git rev-parse --short HEAD` reports GitHub's merge commit instead.
  - Runs `pnpm check`, `pnpm test --run` and `pnpm build` in both workflows.
- **Port:**
  - `prod.yml`: push to `main`, `workflow_dispatch`, and the daily cron. The README advertises daily builds, but `main.yml` has the cron commented out. Deploy with `npx wrangler deploy --strict`.
  - `pr-deploy.yml`: build with `IS_PR_DEPLOY=true`, deploy a preview, comment the URL on the PR. Keep `paths-ignore` for `README.md` and `design-docs/**`.
  - From Innerhelm, add the pipeline duration to the PR comment (a `start_time` step and a `duration` step).
- **Watch out:** `scripts/init.ts` rewrites `./.github/workflows/main.yml` to strip the `if: github.repository == 'tylermercer/astro-cloudflare-starter'` guard. It has to handle both new files, and both need the guard. The README's "Daily builds" and "Commit hash logging" sections name `main.yml`.

### 2. Deploy previews with `wrangler preview`, and turn off workers.dev and sessions

Astroflare deploys PRs with `wrangler versions upload --preview-alias`. Every sibling except Scriptures of the Chosen has moved to `wrangler preview --name=<branch-slug>`, for these reasons:

- `versions upload --preview-alias` looks up the account's workers.dev subdomain, which a **Worker-scoped API token** can't do (`personal:AGENTS.md`, "CI and Deploys").
- Cloudflare doesn't generate preview URLs for Workers that implement a Durable Object (`quickshare:.github/workflows/main.yml`).
- `wrangler preview` reads a `previews` block in `wrangler.jsonc`, so previews get their own vars and bindings instead of production's (`innerhelm:wrangler.jsonc`, `quickshare:wrangler.jsonc`).

What goes with it:

- **`session: false` at the top level of `astro.config`** (`personal:astro.config.mjs`). Otherwise the Cloudflare adapter adds a `SESSION` KV binding that Workers Previews can't use. (The recipe site passes `session: false` to the adapter instead and still needs `recipes:scripts/fix-wrangler-config.js` to strip the binding from the built config; the top-level option makes that script unnecessary.)
- **`"workers_dev": false` and `"preview_urls": true` in `wrangler.jsonc`** for sites served on a custom domain, so a Worker-scoped token can deploy (`personal:wrangler.jsonc`, `recipes:wrangler.jsonc`). `init.ts` would need to ask whether there's a custom domain.
- **Read the preview URL from wrangler's output** instead of building it from the branch slug: `quickshare:.github/workflows/main.yml` runs `wrangler preview --json` with `WRANGLER_OUTPUT_FILE_PATH` and pulls the URL out with `jq`, failing the job if there isn't one. This also removes the hardcoded `tmercer.workers.dev` account subdomain from the workflow, which `init.ts` currently can't template.

### 3. PR deploy demo path

The PR comment links straight to the page that shows off the change, not just the site root. Only Innerhelm has this.

- **Source:** `innerhelm:scripts/set-pr-demo-path.sh`, the `set-pr-demo-path` script in `innerhelm:package.json`, the `env_file` logic and `falti/dotenv-action` step in `innerhelm:.github/workflows/pr-deploy.yml`, and the "PR Deploy Preview Path Configuration" section of `innerhelm:AGENTS.md`.
- **How it works:** `pnpm set-pr-demo-path /some/path/` deletes any `.env.pr-deploy*` and writes `.env.pr-deploy.<branch-slug>` with `PR_DEPLOY_DEMO_PATH`. Keying the file by branch means two PRs merged one after another don't conflict on the same file. The workflow loads the first `.env.pr-deploy.*` (falling back to `.env.pr-deploy`) and appends the path to the preview URL.
- **Port:** copy the script, the `package.json` entry, the workflow steps and the AGENTS.md section.

### 4. Prune the assets cache in CI

The `lib` submodule's caches record when each entry was last used, and CI deletes entries unused for 30 days before saving the Actions cache, so OG images for deleted pages don't pile up forever.

- **Source:** `personal:scripts/prune-assets-cache.ts` (same as Innerhelm's), `lib/cache/pruneFileSystemCache` (commit `fde5fdc` in `tylermercer/utils`), and the `pnpm prune-assets-cache` step after each build in both workflows.
- **Port:** bump the `lib` submodule (Astroflare is on `57ba7ba`, one commit behind), and add the script, a `tsx` dev dependency and the CI step. Astroflare caches into `.cache`, while Innerhelm and the personal website use `assets-cache`. Pick one name and use it in the script, the workflows, `.gitignore` and the worktree script (item 13).
- Innerhelm's `.gitmodules` also sets `branch = main` on the submodule, so `git submodule update --remote` follows `main`.

## Markdown

### 5. Use Sätteri instead of remark

- **Best source:** `personal:astro.config.mjs` and `personal:src/plugins/satteri/em-dashes.ts`. Innerhelm's config has more plugins than a starter needs.
- **Port:** swap `@astrojs/markdown-remark` for `@astrojs/markdown-satteri` and `satteri`, with `features: { gfm: true, smartPunctuation: smartPunctuationWithoutDashes }` and the `em-dashes` mdast plugin with its test.
  - **Don't use Sätteri's own dash handling.** It turns `--` into an en dash. The personal website's plugin turns both `--` and `---` into em dashes, as the current `remark-emdash` plugin does, and leaves code alone. It replaces `lib/plugins/remark/emdash.js` and the `unist-util-visit` dependency.
  - Update the "Markdown" bullet in AGENTS.md.
- **Worth copying with it:**
  - `innerhelm:src/plugins/satteri/auto-import.ts` auto-imports components into MDX and would replace `lib/plugins/astro/mdx-auto-import.ts` if MDX is ever added. `innerhelm:src/plugins/satteri/obsidian-comments.ts` is also general purpose. `mermaid.ts` (build-time diagrams with Pele) is optional.
  - The AGENTS.md gotchas about Sätteri from `innerhelm:AGENTS.md`: tests need `// @vitest-environment node`, and nodes must be cloned with `JSON.parse(JSON.stringify(...))` because `structuredClone` throws.

## SEO and metadata

### 6. Schema.org structured data

- **Best source:** `personal:src/utils/schema.ts` and `schema.test.ts`, and the "Structured Data (schema.org)" section of `personal:AGENTS.md`. Unlike Innerhelm's, it has tests, makes every URL absolute with `absoluteUrl`, escapes `<` when serializing the JSON-LD, takes schemas through one `schemas` prop on `Base.astro`, and doesn't need the `astro-seo-schema` dependency.
- **Port:** keep `getWebSiteSchema`, `getBlogPostingSchema` and `getBreadcrumbSchema` with their tests, and read the site's name, URL and author from one config object that `init.ts` fills in. Add `schema-dts` as a dev dependency.

### 7. Fuller `<head>` in `Base.astro`

Astroflare's `Base.astro` hardcodes `<title>Astro Basics</title>` and has no description. The siblings have:

- `title` and `description` props, a canonical link, `og:*` and `twitter:*` tags (including `twitter:site` and `twitter:creator`), `rel="manifest"`, and an RSS `alternate` link when there's a feed. Source: `innerhelm:src/layouts/Base.astro`.
- A `noindex` prop for pages like `/offline/`.
- **`theme-color` that follows the theme toggle.** Astroflare already has a `ThemeToggle`. Scriptures of the Chosen puts one `<meta name="theme-color">` per color scheme with light and dark colors in data attributes, and updates them when the toggle pins a theme, so the browser chrome matches the page. Source: `sotc:src/utils/syncThemeColorMeta.ts` (tested), `sotc:src/utils/nextThemeOverride.ts`, and the inline script in `sotc:src/layouts/Base.astro`, which repeats the logic for first paint.
- A script that redirects `<name>.<account>.workers.dev` to the custom domain, so the workers.dev URL never gets indexed (`innerhelm:src/layouts/Base.astro`). Not needed if item 2 turns workers.dev off.
- `cleanPageUrl()` from `lib/`, alongside `logCommitHash()`.

### 8. Site files

- ~~**`public/_headers`:** immutable caching on `/_astro/*`.~~ Not needed: the Cloudflare adapter already adds this header to `_headers` at build time.
- **`public/robots.txt`:** Innerhelm blocks AI crawlers (CCBot, GPTBot, Google-Extended, etc.). Ship it as a default that's easy to remove, or document it.
- **Keeping a whole site out of search engines**, as an `init.ts` option for private sites: `X-Robots-Tag: noindex, nofollow` on `/*` in `_headers` plus `<meta name="robots" content="noindex, nofollow">`, and deliberately no `Disallow` in `robots.txt`, since crawlers have to fetch a page to see its `noindex` (`recipes:public/_headers`, `recipes:src/layouts/Base.astro`).
- **Manifest and generated icons:** `@vite-pwa/assets-generator` with `pwa-assets.config.ts` makes the favicons, Apple touch icon and maskable icon from `public/favicon.svg` (`pnpm generate-pwa-assets`). Every sibling has this. Copy it from the recipe site or the personal website, which both document it in a "PWA Icons" section of AGENTS.md and redirect old icon URLs in `public/_redirects`. Both padded the maskable icon's artwork for Android's launcher crop; copy their config so new sites don't repeat that. The service worker caches the manifest and favicon, so this goes with item 12.
- **`@astrojs/sitemap`**, filtering out `/offline/` (`personal:astro.config.mjs`).

## Fonts and local development

### 9. Metric-matched font fallbacks with Fontaine

**Done** in `recipes/design-refresh`, which switches the template to Figtree.

Scriptures of the Chosen adds `FontaineTransform.vite(...)` to the Vite plugins. It generates size-adjusted local fallback faces for the Fontsource fonts, so text doesn't shift when the web fonts load.

- **Source:** `sotc:astro.config.mjs` and the font stacks in `sotc:src/styles/theme.css`.
- **Port:** add `fontaine`, and bring both comments from that config: font stacks have to name the fallbacks (such as `"Inter Variable fallback"`) explicitly, because Fontaine can't rewrite stacks kept in custom properties; and serif fonts need their fallbacks listed by hand, because Fontaine picks sans-serif ones otherwise.

### 10. Named dev hostname

`vite.server.hostname` set to `<site>.localhost` (`personal:astro.config.mjs`, `sotc:astro.config.mjs`). Each project's cookies and storage stay separate in the browser, instead of every project sharing `localhost:4321`. `init.ts` can fill in the name.

## Environments and checks

### 11. Environment helpers, feature flags, `wrangler types` and type checking

- **Environment helpers and flags:** `innerhelm:src/utils/env.ts` (reads `astro:env/client`; exports `isLocalDev`, `isClaudeEnv`, `isPrDeploy`, `isPreviewEnv`, `isProduction` and `getAppMode`), `innerhelm:src/utils/buildEnv.ts` (the `process.env` version for `astro.config`; `personal:` has the same file with tests), `innerhelm:src/featureFlagLevels.ts` and `innerhelm:src/featureFlags.ts` (`off`, `staging` and `production` levels). Declare `IS_PR_DEPLOY`, `CLAUDE_ENV` and `PUBLIC_COMMIT_HASH` in `env.schema` in `astro.config.mjs`. Bring the AGENTS.md gotchas about using `buildEnv.ts` in the config and `env.ts` everywhere else, and about returning `[]` from `getStaticPaths()` for feature-gated routes.
- **Type checking:** add `@astrojs/check` and `typescript` and a `check` script, and run it in CI (item 1).
- **`wrangler types`:** generates `worker-configuration.d.ts` (gitignored). Innerhelm runs it before `dev`, `build`, `check` and `test`. Quickshare runs it with `--env-file .dev.vars.example`, so the generated types don't depend on anyone's real `.dev.vars` and new secrets get added to the committed example file. Port both: the script prefixes and a `.dev.vars.example`.
- **Two TypeScript programs, if a site gets a custom Worker entry** (such as a Durable Object): browser DOM types and the Workers runtime types declare conflicting globals, so Quickshare checks the Worker code with a separate `tsconfig.worker.json` (`quickshare:AGENTS.md`, "Type Checking"). Document it as the pattern to follow rather than adding it to the starter.
- **`wrangler.jsonc`:** bump `compatibility_date` (still `2024-12-04`), and add `"$schema": "node_modules/wrangler/config-schema.json"`, `"observability": { "enabled": true }` and `"not_found_handling": "404-page"` under `assets`.

## Offline reading

### 12. Service worker and offline page

- **Best source:** the personal website, which ported the recipe site's version, which was adapted from Innerhelm's.
  - `personal:src/integrations/service-worker.ts` bundles `src/service-worker.ts` with esbuild to `dist/sw.js` after each build, filling in the precache list (the homepage, `/offline/`, and the CSS, JS and fonts in `/_astro/`) from the build output.
  - `personal:src/service-worker.ts`: HTML is network-first and each page is cached as it's visited; hashed `/_astro/` files are cache-first; other same-origin requests are network-first with the cache as fallback; cross-origin and non-GET requests are left alone. Precaching uses `cache: 'reload'` so a new worker never precaches a stale copy from the HTTP cache.
  - `personal:src/utils/serviceWorkerRouting.ts` and its test hold the routing decisions and the cache names. The cache names have version suffixes, and `activate` deletes every cache not named, so bumping a suffix throws everything away.
  - `personal:src/pages/offline.astro` lists the pages saved on the device.
  - Registration in `personal:src/layouts/Base.astro` happens in production only; in dev it unregisters any old worker and clears its caches, because a worker would serve stale Vite bundles.
  - The "Service Worker" section of `personal:AGENTS.md`.
- This version fixes the problems in Innerhelm's: no hardcoded hero image, caches no longer grow forever, and the offline page's script is typed instead of `// @ts-nocheck`.
- **Optional extra, from the recipe site:** in the installed app, the worker saves every page of the site in the background, so pages open offline even if they were never visited. At build time it records a hash of each page's HTML, so later deploys download only the pages that changed (`recipes:src/service-worker.ts`, `recipes:src/utils/serviceWorkerRouting.ts`). Worth offering as an option for small, reference-style sites.
- `esbuild` becomes a dev dependency (it's already in `vite.ssr.external`).

## Agent tooling

### 13. Worktree script

- **Source:** `personal:scripts/worktree.sh` (same as Innerhelm's), the `worktree` script in `package.json`, and the "Working in Git Worktrees" section of `personal:AGENTS.md`.
- **How it works:** `pnpm worktree new <path> <branch> [<base>]` adds a worktree and sets it up; `pnpm worktree setup` sets up one made another way (such as by an agent tool). Setup symlinks the main checkout's untracked `.env*` and `.dev.vars`, initializes `lib` using the main checkout's copy as a reference, runs `pnpm install --frozen-lockfile --prefer-offline`, and copies (not links) the assets cache so parallel builds can't corrupt it.

### 14. Gitignore entries

Every sibling but Scriptures of the Chosen ignores `.claude/worktrees`; Quickshare and Innerhelm also ignore Playwright MCP output. Add:

```gitignore
# Claude-created worktrees
.claude/worktrees/

# Logs and page snapshots from the Playwright MCP browser tool
.playwright-mcp/

# generated Worker types
worker-configuration.d.ts

# local secrets
.env.local
.dev.vars

# Local scratch notes (not committed)
scratch/
```

### 15. Claude Code settings

- **Source:** `innerhelm:.claude/settings.json` (Quickshare has the same file): `permissions.deny` on `Read` for `.env`, `.env.local`, `.env.*.local`, `.env.production`, `.dev.vars` and similar, so agents can't read secrets. Port as is.
- `innerhelm:.claude/settings.local.json` sets `PLAYWRIGHT_MCP_ALLOWED_ORIGINS` to localhost and the site's preview hostnames. It's a local file, so describe it in the README rather than committing it.

### 16. `agent-build` and a fuller AGENTS.md

- `pnpm agent-build` (`CLAUDE_ENV=true astro build`) builds only a small sample of content so agents can check their changes quickly (Innerhelm, the personal website). Port it once Astroflare has a content collection; until then, keep the `CLAUDE_ENV` flag from item 11.
- **Best source for AGENTS.md:** `personal:AGENTS.md`, the most complete one written for a site like this. Sections worth adapting: "Codebase Overview & Directories" (including `design-docs/`), "TypeScript and Code Conventions" (`undefined` over `null`, no `any`), "Verifying Work", "CI and Deploys", "Working in Git Worktrees", "Styles" (no `!important`, cascade layers, utility classes), plus a "Known Gotchas" list like Innerhelm's.
- **Git rule** from `recipes:AGENTS.md`: never create merge commits; rebase onto `main` and push with `--force-with-lease`.
- **Design language:** the recipe site keeps a `DESIGN.md` and a design-principles doc, and Innerhelm has `design.md`. A stub `DESIGN.md` that AGENTS.md points to would prompt each new site to write one.

## Considered and left out

- **Pagefind search** (`recipes:package.json`, `recipes:src/components/Search.astro`): useful, but only for sites with enough content to search. Could become an optional recipe later.
- **StatiCrypt-encrypted previews** (Innerhelm, the recipe site, the personal website): tied to their drafts preview builds, which we're omitting.
- **Commit hash from `git rev-parse` in the config** (`sotc:astro.config.mjs`): Astroflare gets it from CI through `PUBLIC_COMMIT_HASH`, which covers the same need.
- **Playwright end-to-end tests** (Innerhelm, Scriptures of the Chosen): site-specific so far; Scriptures of the Chosen has them commented out of CI.

## Suggested order

1. Gitignore, Claude settings and `lib` bump (items 14, 15, and the submodule from 4): trivial and independent.
2. `session: false`, `wrangler.jsonc` cleanup and `wrangler types` (items 2, 11), which the workflows depend on.
3. Workflow split with `wrangler preview`, the demo path and cache pruning (items 1–4), updating `init.ts` and the README together.
4. Environment helpers and flags (item 11).
5. Sätteri (item 5).
6. `<head>`, schema, site files, Fontaine and the dev hostname (items 6–10).
7. Service worker and offline page (item 12).
8. Worktree script and AGENTS.md (items 13, 16).
