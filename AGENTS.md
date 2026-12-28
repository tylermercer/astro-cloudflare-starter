# Agent Instructions

## Codebase Overview & Directories

- **`src/`**: the Astro site: `components/`, `layouts/`, `pages/`, `styles/`, `utils/`, `integrations/` (Astro integrations used by `astro.config.ts`), and `auth/` and `db/` for user accounts (see User Accounts). `src/site.ts` holds the site's name, description and color.
- **`migrations/`**: the D1 database's SQL migrations, generated from `src/db/schema.ts`.
- **`lib/`**: **git submodule** of utilities shared with other sites (file system caches, Vite and Sass plugins, small helpers).
- **`scripts/`**: development and CI scripts, such as `worktree.sh` and `prune-assets-cache.ts`, and the git hooks (`git-hooks/`, see Git Hooks).
- **`tests/`**: the mocks Vitest uses for modules that only exist in a build (`varlock/env`). Unit tests sit next to the code they test, as `*.test.ts`.
- **`design-docs/`**: designs and plans for features, written before building them.
- **`DESIGN.md`**: the site's visual design: its look, colors, type and components. Read it before changing how the site looks, and update it when the design changes.

## TypeScript and Code Conventions

- **Use `undefined` instead of `null`** for optional or missing values, in types, interfaces, schemas and helper functions.
- **Strictest type checking**: `tsconfig.json` extends `astro/tsconfigs/strictest`. Leave an optional property out rather than setting it to `undefined` (`exactOptionalPropertyTypes`), and handle `undefined` from array and index access (`noUncheckedIndexedAccess`).
- **No `any`**: explicit `any` and `as any` are disallowed. Use specific types, type-safe parsing, or `unknown` with narrowing.

## Git

- **Never create merge commits.** To bring a branch up to date with `main`, rebase it onto `main` (`git rebase origin/main`) and push with `git push --force-with-lease`. Don't use `git merge`, or `git pull` without `--rebase` or `--ff-only`.

## Import Aliases

`tsconfig.json` defines these import aliases, which Vitest (`vitest.config.ts`) resolves too:

- `@styles/*`: maps to `src/styles/*`
- `@components/*`: maps to `src/components/*`
- `@assets/*`: maps to `src/assets/*`
- `@layouts/*`: maps to `src/layouts/*`
- `@utils/*`: maps to `src/utils/*`

Use an alias where it makes an import shorter than the relative path. Compare the two without the `.ts` extension; on a tie, keep the relative path. For example:

- A component importing a util uses `@utils/getBaseUrl`, not `../../utils/getBaseUrl`.
- A component importing a sibling, or one a folder over, uses the relative path: `../expando/ExpandoLink.astro`, not `@components/expando/ExpandoLink.astro`.
- A test beside its module imports it as `./module`.

This applies in `src/` and `tests/`. Code that Node loads before Vite (`astro.config.ts`, `scripts/`, `upgrades/`) uses relative paths.

## Astro Configuration (astro.config.ts)

The `astro.config.ts` file contains the Astro project configuration. Key things to note:

- **Output Mode**: The site is configured for static output (`output: "static"`), but the project may have SSR routes, which will be designated by `export const prerender = false;` in the route Astro file. List each server-rendered route's path in `assets.run_worker_first` in `wrangler.jsonc`: a browser's navigation to a path with no built file otherwise gets the 404 page without the Worker running.
- **Adapter**: It uses the `@astrojs/cloudflare` adapter for deployment.
- **Markdown**: Markdown is processed by [Sätteri](https://github.com/bruits/satteri) (`@astrojs/markdown-satteri`), not remark. Its options and plugins are in `src/markdownOptions.ts`, which `src/markdownOptions.test.ts` renders sample Markdown with. Smart punctuation turns `---` into an em dash and `--` into an en dash. Sätteri plugins are written with `defineMdastPlugin`/`defineHastPlugin` from `satteri`, not as remark or rehype plugins.
- **Vite Configuration**: Includes Fontaine's font fallbacks, and SSR external dependencies (to allow OG image generation at build time)

## Secrets

- **Don't read env files**: `.env*` and `.dev.vars` hold secrets, and `.claude/settings.json` denies reading them. The exception is `.env.schema`, which holds no values and is safe to read and edit: it lists every variable (see Environment Variables below).
- **Check values with `pnpm exec varlock load --agent`**, which prints the resolved variables as JSON with secrets redacted. Don't run Varlock commands that print raw values (`varlock load --format env`, `shell`, `json` or `json-full` without `--agent`, `varlock reveal`, `varlock printenv`), and never put a secret's value in code, a commit or a chat. If a secret needs setting, ask the person to put it in `.env.local`.

## Styles and Fonts

- **CSS layers**: styles live in `src/styles/` in the cascade layers declared in `_layers.scss` (`theme`, `base`, `layouts`, `utilities`). Layout classes start with `l-` and utility classes with `u-`; reuse them before writing new CSS.
- **Avoid `!important`**: override a rule with one that comes later in the source order (or in a later layer) and has at least the same specificity.
- **Organization**: follow [How I organize my CSS](https://tylermercer.net/posts/software/how-i-organize-my-css/), which this setup is based on.
- **Fonts**: web fonts are imported with Fontsource in `src/layouts/Base.astro`, and Fontaine (`astro.config.ts`) generates a size-matched `"<family> fallback"` face for each, so text doesn't shift as fonts load. A font stack kept in a custom property must name the fallback right after the font, e.g. `'Figtree Variable', 'Figtree Variable fallback', system-ui, sans-serif`. For a serif or monospace font, list local fallbacks for it under Fontaine's `fallbacks` option.
- **Site name, description and color**: `SITE_NAME`, `SITE_DESCRIPTION` and `THEME_COLOR` in `src/site.ts`. Keep `THEME_COLOR` the same as `$themeColor` in `src/styles/theme.scss`.

## Verifying Work

Before finishing a change, run:

1. `pnpm check`: generates the Worker types (`pnpm types`) and type checks the project with `astro check`.
2. `pnpm test`: the unit tests.
3. `pnpm build`: then look at the built HTML in `dist/` for pages the change affects.

After changing `.env.schema`, also run `pnpm exec varlock load --agent`, which fails if a variable is missing or invalid.

## Environment Variables

[Varlock](https://varlock.dev) manages the site's environment variables; its agent skill is in `.agents/skills/varlock`. `.env.schema` declares every one of them, with its type, whether it's required and whether it's a secret, and is the only place to declare one: Astro's `env.schema` isn't used, and `pnpm types` (`varlock-wrangler types`) generates the Worker's `Env` type from it. Values come from, in rising precedence, `.env.schema`'s defaults, the git-ignored `.env` and `.env.local`, and the process environment (where CI sets them). Varlock turns every key in `.env` and `.env.local` into a variable, a secret unless `.env.schema` declares it `@public`, so each key there should be declared; keep tool credentials such as `CLOUDFLARE_API_TOKEN` out of them. Mode files such as `.env.production` aren't loaded. There's no `.dev.vars`: Varlock gives the dev server its values, and a `.dev.vars` file would clash with it.

- **Reading them:** `import { ENV } from 'varlock/env'` gives typed values (booleans are booleans), on the server and, for `@public` items, in client code. Varlock writes their types to `env.d.ts` (git-ignored) whenever it loads the schema.
- **Adding one:** declare it in `.env.schema` with a comment saying what it's for. Items are secrets unless marked `@public`; mark each secret `@sensitive` too, and `@required` if the site can't run without it. A secret that a pull request's checks need must also be set in CI (in the workflows' `env`, from a GitHub secret), or left optional. Add a value for the test mock in `tests/mocks/varlock-env.ts` if code that tests import reads it. Server code reads it through `ENV` too, not `env` from `cloudflare:workers`: in `astro dev`, only `ENV` gets the values. Give a secret a real value in `.env.local`, or a long random string if the site doesn't need a working one locally, not a placeholder such as `foo`: Varlock fails the build when a secret's value appears in a page. In a workflow, don't set an item that has a default or a type (`@type=boolean`, `@type=url`) from a secret or variable that may be unset: GitHub passes an empty string, which overrides the default and fails validation.
- **Cloudflare credentials:** `CLOUDFLARE_ACCOUNT_ID` is declared, since wrangler reads it on deploy. `CLOUDFLARE_API_TOKEN` isn't, and must never be in `.env` or `.env.local`: Varlock would upload it to the Worker. It lives only in CI's secrets; locally, `wrangler login` replaces it.
- **Serving the build locally:** after `pnpm build`, run `pnpm exec varlock-wrangler dev`, not `wrangler dev`, which doesn't give the Worker its variables.
- **On deploy**, `varlock-wrangler` uploads every variable that has a value to the Worker, the public ones as vars and the secrets as secrets, along with `__VARLOCK_ENV`, which `ENV` reads. Secrets set in the Cloudflare dashboard or with `wrangler secret put` stay on the Worker, but `ENV` doesn't see them, so a secret the site reads must be in `.env.schema` and set in the deploy job's environment.

## Environments

`src/utils/env.ts` says where the code is running: `appMode` is `local` (`astro dev`), `claude` (a build with `CLAUDE_ENV=true`), `pr` (a pull request's preview deploy, built with `IS_PR_DEPLOY=true`) or `production`, and `isLocalDev`, `isClaudeEnv`, `isPrDeploy` and `isProduction` are shorthands. Use them rather than reading env vars directly. In `astro.config.ts`, use `src/utils/buildEnv.ts` instead: `env.ts` reads `import.meta.env.DEV`, which isn't set while the config loads. Environment variables are declared in `.env.schema` (see Environment Variables).

## Feature Flags

Gate unfinished features with flags. Set each flag's level in `src/featureFlagLevels.ts` (`off`, `staging`: on everywhere except production, or `production`), and check it with `isFeatureEnabled('flag-name')` from `src/featureFlags.ts`. For a page that shouldn't exist in production yet, call `isFeatureEnabled` in the route's `getStaticPaths()` and return `[]` when it's off. When a flag has been at `production` for a while, remove it and its checks.

## CI and Deploys

`.github/workflows/prod.yml` deploys each push to `main` to production, after `pnpm check` and `pnpm test` pass.

`.github/workflows/pr-deploy.yml` runs the same checks on each pull request, builds it with `IS_PR_DEPLOY=true`, deploys it as a Workers Preview named after the branch (`varlock-wrangler preview --name`), and comments the preview URL on the PR. Use `wrangler preview`, not `wrangler versions upload --preview-alias`, which a Worker-scoped API token can't run.

Both deploy with `varlock-wrangler`, never plain `wrangler deploy` or `wrangler preview`: it uploads the variables in `.env.schema` along with the Worker, and a server-rendered route's Worker fails without them. The variables CI sets are in each job's `env`, so the build and the deploy see the same values.

Build caches (such as rendered OG images) go in `assets-cache/`, which CI saves between runs. The caches in `lib/cache` mark an entry as used whenever a build reads it, and after each build CI runs `pnpm prune-assets-cache`, which deletes entries no build has used in 30 days. Locally, run it only right after a full `pnpm build`.

## PR Deploy Demo Path

Before opening a pull request, run `pnpm set-pr-demo-path <path>` and commit the file it writes, so the PR's deploy comment links to the page that best shows the change. `<path>` must be a real page on the site that starts with `/`, such as `/` or `/posts/my-post/`. The file is named after the branch, and each line ends with the branch's name, so parallel PRs don't conflict over it: write it with the script, not by hand. (They still can when a path of about 30 characters or more is the same in both PRs and in the file on `main`. If a rebase stops on these files, run the script again with the same arguments, then `git add -A -- '.env.pr-deploy.*'` and `git rebase --continue`.) The script deletes the other branches' files, so a PR stacked on another one deletes that one's file; that's harmless as long as the lower PR merges first.

To set environment variables for the PR's preview too, add them after the path: `pnpm set-pr-demo-path / IS_PR_DEPLOY=false` builds the preview as production would be, with `staging` features off. They apply to that branch's build and deployed Worker, over the values CI sets, and not to its type check or tests, or to other branches once the file is merged. A variable has to be declared in `.env.schema` for the site to read it. The file is committed, so never put a secret in it.

## Working in Git Worktrees

A fresh worktree can't build without setup: it lacks the untracked `.env*` files (such as `.env.local`), the `lib` submodule and `node_modules`. It also starts without `assets-cache/`, so its first build regenerates every cached asset.

- **New worktree:** `pnpm worktree new <path> <branch> [<base>]` adds the worktree, creating `<branch>` from `<base>` (default `origin/main`) unless it exists, and then sets it up.
- **Worktree made another way** (for example by an agent tool): run `pnpm worktree setup` inside it.

Setup symlinks the main checkout's untracked `.env*` and `.dev.vars*` files, checks out `lib`, runs `pnpm install --frozen-lockfile`, and copies the main checkout's `assets-cache/`. The cache is copied, not shared, so parallel builds never write the same file.

## Git Hooks

A fresh `pnpm install` turns on the hooks in `.githooks/`: `scripts/git-hooks/install.ts` sets `core.hooksPath`, which replaces any hooks in `.git/hooks/`. If dependencies were already up to date, pnpm skips that step, so run `pnpm install-hooks` once in a checkout that doesn't have the hooks yet. They aren't installed in CI, and `git commit --no-verify` skips them for one commit. The hook scripts run directly in Node, so they import each other with `.ts` extensions and can't use import aliases.

- **Formatting:** the pre-commit hook runs [oxfmt](https://oxc.rs/docs/guide/usage/formatter) on the staged files and commits the result. In a partly staged file, only the staged part is formatted. `pnpm fmt` formats the whole project and `pnpm fmt:check` lists unformatted files. `oxfmt.config.ts` lists what's left out, and oxfmt skips `.astro` files unless its `astro` option is on. CI doesn't check formatting.
- **Files that were never formatted:** the hook formats a file as a whole, so the first commit that changes one reformats all of it.

## Known Gotchas

- **Sätteri tests need the `node` environment**: Sätteri's buffers don't work across jsdom's realm, so put `// @vitest-environment node` at the top of tests that call Sätteri.
- **Cloning Sätteri nodes**: Sätteri nodes hold references `structuredClone` can't copy; deep-clone them with `JSON.parse(JSON.stringify(node))`.
- **Astro sessions are off** (`session: false` in `astro.config.ts`), because the Cloudflare adapter's `SESSION` KV binding stops Workers Previews from deploying. To use sessions, turn them back on and give previews their own KV namespace under `previews` in `wrangler.jsonc`.

## Page Metadata

`src/layouts/Base.astro` writes each page's `<title>`, description, canonical link, and Open Graph and Twitter tags for link previews. Pass `title` (the page's own; the site name is added, and the home page leaves it out), `description` (defaults to `SITE_DESCRIPTION`), and `image` and `imageAlt` for a page with its own preview image (otherwise it gets a generated one: see below). Pass `noindex` for pages that shouldn't be in search results, such as the 404 page. Also add their paths to `UNLISTED_PATHS` in `src/utils/isSitemapPage.ts`, so `@astrojs/sitemap` leaves them out of the sitemap. Use `ogType="article"` for posts.

## Removing or Moving Pages (Anti-Linkrot)

`src/integrations/antiLinkrot.ts` fails the build when a page in production's sitemap (fetched from `site`) is in neither the new sitemap nor a redirect, so links to it from elsewhere don't break. When you remove or move a page, add a rule for its old path to `public/_redirects` (`/old-path/ /new-path/ 301`; sources match exactly, so keep the trailing slash the sitemap had; a `200` rewrite or `404` doesn't count), or to `redirects` in `astro.config.ts`. A page gone with no replacement is redirected to its nearest page (its listing, or `/`). Keep old redirects: once one is deployed, production's sitemap no longer lists the old path, so removing the redirect later isn't caught.

Never redirect a page that still exists: one that's still built but left the sitemap (`noindex`) passes, and one made server-rendered (`prerender = false`) belongs in the sitemap through `customPages` in the `sitemap()` options. If the build names pages added to `main` since this branch was made, run `git fetch` and rebase onto `origin/main`, then push again (re-running a pull request's workflow rebuilds the same merge). When production has no sitemap yet, the build warns that nothing was checked. When it can't be read otherwise, CI builds fail (production should be reachable from CI) and local and agent (`CLAUDE_ENV`) builds warn. A build that fails because production's sitemap couldn't be read isn't missing pages: don't add redirects or change `site`; say why it couldn't be read. To deploy while production's sitemap is down, set the `ANTI_LINKROT_STRICT` repository variable to `false`, and delete it afterwards. A build that leaves content out on purpose must leave the integration out, or it always fails.

## Open Graph Images

Every page that isn't `noindex` gets a generated 1200×630 link preview image, unless it passes its own `image`. `src/pages/og-images/[...page].png.ts` renders one at build time for each page in `ogImagePages()` (`src/pages/og-images/_og-utils/pages.ts`), at `ogImagePath()` from `src/utils/ogImagePath.ts` (`/og-images/home.png`, `/og-images/posts/hello.png`), and other pages use the home page's. To give pages their own, add them to `ogImagePages()`, mapping a content collection's entries to their paths, titles and descriptions.

- **Design:** `_og-utils/OgImage.astro`, rendered to PNG by Satori with `lib/og-image/OgImageRenderer.ts`. Satori supports only some CSS (every element is a flexbox, no custom properties), so `_og-utils/renderer.ts` passes in the theme's colors and the site's name. It reads Figtree from Fontsource's static `.woff` files, since Satori can't read `.woff2`. Text doesn't flow across elements, so keep each text block to one style. Open `/og-images/home.png` in `astro dev` to see a change.
- **Cache:** images are cached in `assets-cache/og-images`, keyed on their text, the template's source, the site's name and its colors, so changing any of them renders them again.
- **Node at build time:** rendering needs `sharp` and `fs`, so `astro.config.ts` sets the Cloudflare adapter's `prerenderEnvironment: 'node'`. Prerendered routes can use Node; server-rendered routes still run in workerd.

## Structured Data (schema.org)

`src/utils/schema.ts` builds schema.org JSON-LD, typed with `schema-dts`. Pass a page's schemas to `Base.astro` through its `schemas` prop; it renders them in one `<script type="application/ld+json">` and adds the `WebSite` schema on the home page. The helpers take the site's URL (`Astro.site`) and make every URL absolute; serialize with `toJsonLd`, which escapes `<`.

## PWA Icons (pwa-assets.config.ts)

`favicon.ico`, the web app manifest's icons (`pwa-*.png`, `maskable-icon-512x512.png`) and `apple-touch-icon-180x180.png` in `public/` are generated from `public/favicon.svg` by `@vite-pwa/assets-generator`. After changing the SVG, run `pnpm generate-pwa-assets` and commit the results. The manifest is `src/pages/site.webmanifest.ts`, built from `src/site.ts`; `THEME_COLOR` there colors it and the icons' backgrounds.

## Offline Reading (Service Worker)

`src/service-worker.ts` is bundled to `/sw.js` by `src/integrations/serviceWorker.ts` after each build, and registered by `Base.astro` everywhere except local development (where it would serve stale Vite bundles). Pages are network first and kept for offline reading; `/_astro/` files are cache first; anything else on the site is network first. Its routing decisions are in `src/utils/serviceWorkerRouting.ts`, with tests: change them there. When the network is down, a page that isn't cached gets `src/pages/offline.astro`, which lists the cached pages. To throw away every cache, bump the versions in `CACHE_NAMES`. Server-rendered routes under `/api/` and the account pages under `/account/` are never cached; add other live routes to `cacheStrategyFor`.

## User Accounts

People can have accounts, through [Better Auth](https://better-auth.com): they sign in with a magic link emailed to them, and the first sign-in makes the account. It's off until a site turns it on (the `user-accounts` flag in `src/featureFlagLevels.ts`); while it's off, `/account/`, `/account/sign-in/` and `/api/auth/*` answer 404, and the header has no Account link.

- **Code:** `src/auth/auth.ts` sets up Better Auth (`createAuth`, one per request, since a Worker's D1 binding comes with the request). `src/pages/api/auth/[...all].ts` serves its routes. Server-rendered pages and endpoints read the visitor with `getSession(Astro.request.headers)` from `src/auth/getSession.ts`, which returns `undefined` for a signed-out visitor; browser scripts use `authClient` from `src/auth/authClient.ts`. Prerendered pages are the same for everyone, so a page that depends on who's reading needs `export const prerender = false`, a `Cache-Control: private, no-store` header, and a path the service worker skips (`cacheStrategyFor` in `src/utils/serviceWorkerRouting.ts`).
- **Routing:** Cloudflare answers a browser's navigation to a path with no built file with the 404 page, without running the Worker, so `run_worker_first` under `assets` in `wrangler.jsonc` lists the server-rendered paths (`/api/*` and `/account/*`). Add the path of any new server-rendered page there. The dev server doesn't show this; check a new page by opening it in a browser on a preview, or with `curl -H 'sec-fetch-mode: navigate'`.
- **Pages:** `src/pages/account/sign-in.astro` asks for an email address; `src/pages/account/index.astro` shows the account, with the name, signing out and deleting it. Both are server-rendered and `noindex`.
- **Database:** Better Auth's tables are in `src/db/schema.ts`, for Drizzle, in a D1 database bound as `DB` (`getD1()` and `getDb()` in `src/db/db.ts`). Add the site's own tables there too. After changing the schema, run `pnpm db:generate` to write a migration in `migrations/`, `pnpm db:migrate:local` to apply it to the dev server's database, and commit it; apply it to the preview and production databases (`pnpm db:migrate:preview`, `pnpm db:migrate:prod`) before deploying code that needs it. Never edit a migration that has been applied anywhere: add another. A new worktree starts with an empty local database (`.wrangler/` isn't copied), so run `pnpm db:migrate:local` in it.
- **Email:** `src/utils/sendEmail.ts` sends through Resend. On the dev server it prints the email to the terminal instead (`astro dev logs` when the server runs detached), so open the magic link from there.
- **Allowed hosts:** magic links point at the host the request came to, but only one of the site's own: `site` in `astro.config.ts`, `WORKERS_DEV_HOST` in `src/site.ts` and the PR previews beside it, and, on the dev server, `localhost` (`src/utils/authAllowedHosts.ts`). A site on another domain needs `site` set to it.
- **Rate limits:** each IP address can ask for 5 magic links in 10 minutes, counted in D1. The dev server doesn't limit.

### Turning accounts on

1. Create the databases, one for production and one for PR previews (Previews don't share production's bindings): `pnpm exec wrangler d1 create <name>-db` and `pnpm exec wrangler d1 create <name>-db-preview`.
2. In `wrangler.jsonc`, bind them as `DB`: `"d1_databases": [{ "binding": "DB", "database_name": "<name>-db", "database_id": "<id>", "migrations_dir": "migrations" }]` at the top level, and the preview database the same way inside a `"previews"` block. `wrangler d1 migrations apply` doesn't read the `previews` block, so `pnpm db:migrate:preview` reads a `wrangler.preview-db.jsonc` beside it: `{ "name": "<worker name>", "d1_databases": [{ "binding": "DB", "database_name": "<name>-db-preview", "database_id": "<id>", "migrations_dir": "migrations" }] }`. Commit both (database IDs aren't secrets), and run `pnpm types`.
3. Apply the migrations: `pnpm db:migrate:local`, `pnpm db:migrate:preview` and `pnpm db:migrate:prod`.
4. Set the variables (declared in `.env.schema`). Give `AUTH_EMAIL_FROM` its value in `.env.schema` itself: an address on a domain verified in Resend, such as `My Site <accounts@mail.example.com>`. Put a `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) in `.env.local`. For CI, add `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRET_PREVIEW` (another random string, so a preview can't sign sessions production accepts) and `RESEND_API_KEY` as repository secrets, and set them in the jobs' `env`: `BETTER_AUTH_SECRET: ${{ secrets.BETTER_AUTH_SECRET }}` and `RESEND_API_KEY: ${{ secrets.RESEND_API_KEY }}` in `prod.yml`, and `BETTER_AUTH_SECRET: ${{ secrets.BETTER_AUTH_SECRET_PREVIEW }}` and the same `RESEND_API_KEY` in `pr-deploy.yml`.
5. Raise the flag to `staging`, and check sign-in on the dev server and, in a browser, on a PR's preview: the emailed link should open `/account/` signed in, and a sixth link asked for within 10 minutes should be refused with a message to wait. Then raise it to `production`.

## Utility Functions (src/utils)

The `src/utils` directory contains various helper and utility functions, with each function typically residing in its own TypeScript file.

For example, `src/utils/getBaseUrl.ts` provides a function to get the base URL of the site, differentiating between production and development environments.

When looking for or creating reusable utility logic, check this directory first.

## Pages and Routing (src/pages)

The `src/pages` directory is where Astro's file-based routing happens. Each `.astro`, `.md`, or `.mdx` file in this directory (or its subdirectories) becomes a page on the site.

- **Static Routes**: Files like `src/pages/index.astro` create routes corresponding to their path (e.g., `/`).
- **Dynamic Routes**: The project uses dynamic routes for content collections. For example, `src/pages/posts/[slug].astro` generates pages for individual blog posts. The `getStaticPaths` function in these files is responsible for determining which paths are generated at build time.
- **API Routes**: Files in `src/pages/api/` are used to create API endpoints. For example, `src/pages/api/submit-form.ts`.

## Testing Guidance (Vitest)

This project uses [Vitest](https://vitest.dev/) for unit testing utility functions and helper modules.

- **Running Tests**: Run unit tests once with `pnpm test` (`vitest run`) or in watch mode with `pnpm test:watch` (`vitest`).
- **File Naming & Co-location**: Co-locate unit test files alongside the module they test, using the `.test.ts` (or `.spec.ts`) extension (e.g. `src/utils/logCommitHash.test.ts`).
- **Imports**: Vitest resolves the same import aliases as `tsconfig.json`. A test imports its module as `./module`, and anything else by the rule in Import Aliases.
- **Best Practices**:
  - Always write unit tests when creating new utility functions or modifying existing ones in `src/utils/` or helper modules.
  - Mock browser APIs (like `window.location` or `localStorage`) cleanly using Vitest utilities (`vi.fn()`, `vi.spyOn()`) and reset mocks after tests.
  - Maintain thorough test coverage for edge cases, null/undefined inputs, and environment variable states.

<!-- template-only:start -->

## Maintaining the template

This repo is the Astroflare template. `scripts/init.ts` removes this section, the `upgrades/` folder, the recipes pages and the template's `design-docs/` when someone makes a site from it, so put anything that only matters while working on the template inside `<!-- template-only:start -->` and `<!-- template-only:end -->` markers like the ones around this section (in code, such as an Astro file's frontmatter, use `// template-only:start` and `// template-only:end` lines).

- **Design isn't a recipe:** each site has its own look, so changes to the template's visual design (colors, layout, the home page) don't need recipes. Techniques a site with any design would want, such as Fontaine's font fallbacks, do.
- **Upgrade recipes:** sites made from the template are copies, so they only get later features through the recipes in `upgrades/`. Any change that a site made from the template would want comes with a new or revised recipe in the same PR, and with a patch if it changes files a site has: commit the change, then run `node upgrades/make-patch.ts <recipe-id>`, and run it again after any later commit to the change. `upgrades/README.md` says how to write both; `upgrades/recipes.test.ts` checks their numbering, frontmatter and sections, and the Recipe Patches workflow (`make-patch.ts --check`) checks that a PR's patches match its last commit. Before opening the PR, run the `recipe-reviewer` agent on each new or changed recipe, and fix what it reports.
- **Revising recipes:** a fix or refinement to what a recipe set up changes that recipe in place and raises its `revision`, with an entry under its **Revisions** saying how a site that has the earlier revision catches up, and a revision patch (`node upgrades/make-patch.ts <recipe-id>.r<N>`) if it changes files a site has. A recipe's earlier patches never change. A new feature, or one a site might decline on its own, gets a new recipe instead. "Revising a recipe" in `upgrades/README.md` has the details; sites record each recipe's revision in `astroflare.json`, so an upgrade brings them up to date.
- **The recipes index:** `src/pages/recipes/` renders `upgrades/` as pages on the template's own site, linked from the header inside `template-only` markers. `init.ts` deletes the folder and strips the markers (`TEMPLATE_ONLY_PATHS` and `TEMPLATE_MARKED_FILES` in `scripts/initSteps.ts`). Put any other template-only page in that folder, mark any other template-only link, and add new marked files to that list; a test fails if a marked file is missing from it. `.github/workflows/template-cleanup.yml` runs the same cleanup in CI (`scripts/templateCleanup.ts`) and checks that the resulting site type checks, passes its tests and builds.
- **`init.ts`:** if a change renames something `init.ts` customizes (the project name `astroflare`, the display name in `src/site.ts`, the `tmercer` Workers subdomain, the theme color) or moves one of the files it edits, update `init.ts` to match. Its file changes live in `scripts/initSteps.ts`, which has tests.
- **The template's own domain:** the template's site is served at `astroflare.tylermercer.net`. Its route is in a `template-only` block in `wrangler.jsonc`, and `init.ts` sets `site` in `astro.config.ts` to a new site's workers.dev URL (`setSiteUrl`), so sites made from the template don't point at it.

<!-- template-only:end -->
