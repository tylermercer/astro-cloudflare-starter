---
id: 0031-user-accounts
title: Add user accounts with magic-link sign-in
added: 2026-12-09
requires:
  [
    0008-environment-helpers,
    0009-feature-flags,
    0017-page-metadata,
    0028-cloudflare-workers-types,
    0030-varlock,
  ]
assumes: [astro, cloudflare-workers]
opt-in: true
---

## What and why

People can have accounts on the site. They sign in with a link emailed to them (a magic link), and the first sign-in makes the account, so there are no passwords to store, reset or leak. The account page shows their email address, lets them change their name, sign out, and delete the account. Server-rendered pages and endpoints can read who's signed in, which is what a site builds on: comments, saved items, members-only pages.

- **[Better Auth](https://better-auth.com)** handles sessions, magic links and account changes, at `/api/auth/*`. It's set up per request (`createAuth(d1)`), because a Worker's D1 binding comes with the request; module-level singletons, as in earlier attempts at this, break across Worker isolates.
- **Cloudflare D1, through Drizzle,** holds its tables. Drizzle generates SQL migrations from `src/db/schema.ts`, which wrangler applies. The site's own tables go in the same schema.
- **Resend** sends the emails. On the dev server they're printed to the terminal instead, so sign-in works locally with no email provider.
- **Rate limits:** anyone can ask for a magic link to any address, so each IP address may ask for 5 in 10 minutes. The counters live in D1, since Worker isolates don't share memory.
- **Allowed hosts:** a magic link points at the host its request came to, so one asked for on a PR's preview opens that preview, but only if that host is one of the site's own (production, its workers.dev address and the previews beside it, and localhost on the dev server). Anything else gets an error rather than a link to it.
- **The pages** (`/account/sign-in/` and `/account/`) are server-rendered Astro pages with small scripts, in the site's own styles. No UI framework is added. They're `noindex`, sent with `Cache-Control: private, no-store`, and skipped by the service worker.
- **Behind a flag** (`user-accounts`), at `off` in the template: accounts need a D1 database and secrets that each site creates for itself, so the template has no D1 binding in `wrangler.jsonc`. While the flag is off, the pages and `/api/auth/*` answer 404 and the header has no Account link. AGENTS.md's "Turning accounts on" lists the steps.

It's opt-in: ask the person. Innerhelm has run this setup (with comments built on it); this version drops its comments, Preact app and Turnstile.

## Already has it?

The site has an auth library (`better-auth`, `lucia`, `@auth/*`, Clerk, Supabase Auth) in `package.json`, or sign-in pages and a session check of its own. If it's Better Auth on D1, record `applied-differently` and compare it with the template's: the allowed hosts, the rate limit's D1 storage and the per-request instance are the parts most often missing. Any other auth: record `applied-differently` unless the person wants to switch. If they do, ask them about existing users (copy their email addresses into `user`, or start fresh), sessions (everyone is signed out), and the old routes (remove them, and redirect old sign-in paths as `0029-anti-linkrot` describes). Whether or not it has auth, check that the site has no `/account/` or `/api/auth/` routes of its own; if it does, ask which to keep before applying.

D1 or Drizzle without auth doesn't count as having it: see **Adapting it**.

## Reference files

- `src/auth/auth.ts`: Better Auth's setup (`createAuth`, the `Session` type)
- `src/auth/getSession.ts`: the signed-in visitor, for server-rendered pages and endpoints
- `src/auth/authClient.ts`: Better Auth's client, for browser scripts
- `src/db/schema.ts`: the tables, for Drizzle
- `src/db/db.ts`: `getD1()` (the `DB` binding, or undefined) and `getDb()`
- `drizzle.config.ts` and `migrations/` (the SQL file and `meta/`): the migration that creates the tables, and drizzle-kit's record of it
- `src/pages/api/auth/[...all].ts`: Better Auth's routes
- `src/pages/account/sign-in.astro` and `src/pages/account/index.astro`: the pages
- `src/utils/sendEmail.ts`, `src/utils/magicLinkEmail.ts`, `src/utils/authAllowedHosts.ts` and their tests
- `src/site.ts`: `WORKERS_DEV_HOST`
- `src/featureFlagLevels.ts`: the `user-accounts` flag
- `src/layouts/Base.astro`: the header's Account link
- `src/utils/serviceWorkerRouting.ts` and its test: `/account/` is never cached
- `src/styles/base.scss`: text field and label styles
- `.env.schema`: `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `AUTH_EMAIL_FROM`
- `package.json`: the `db:*` scripts
- `DESIGN.md`: "Text fields", "Forms" and "Destructive actions"

## Steps

1. Apply the patch. It brings the code with the flag at `off`, so nothing changes for readers yet. On a site that doesn't take the patch, copy the reference files (with `migrations/meta/`, unless the site already uses Drizzle: see **Adapting it**) and add the three entries to `.env.schema`.

   **Rename the patch's `l-stack` classes** if the site's `.l-stack` layers its children, as it does after revision 2 of `0026-agents-md-conventions`: the patch uses the name for a column, so its forms would pile up in one place. Change every `l-stack` in `src/pages/account/`, and in the lines the patch adds to `DESIGN.md`, to `l-column` or the site's own column class.

2. Resolve `package.json` first if the patch left it conflicted, which it usually does: take the site's side (`git checkout --ours package.json`), then copy in the four `db:*` scripts from the patch. `drizzle-kit` brings esbuild, so make sure `allowBuilds` in `pnpm-workspace.yaml` has `esbuild: true` (pnpm 11 otherwise stops with `ERR_PNPM_IGNORED_BUILDS`; see `0027-og-images` for the placeholder it writes). Then install the packages, leaving out any the site has: `pnpm add better-auth@^1.7.30 drizzle-orm@^0.45.4 resend@^6.43.0` and `pnpm add -D drizzle-kit@^0.31.11 @cloudflare/workers-types@^5.20261207.1`.
3. Set `WORKERS_DEV_HOST` in `src/site.ts` to the site's own `<worker name>.<account subdomain>.workers.dev` (the Worker's name is `name` in `wrangler.jsonc`, and the account's subdomain is the part before `.workers.dev` in the URLs of the site's PR previews or deploys). The patch has the template's `astroflare.tmercer.workers.dev`. If there's no preview or deploy URL to read the subdomain from, ask the person for it (it's on the Workers & Pages overview in the Cloudflare dashboard). Set it even if the site turns workers.dev off: it only adds to the allowed hosts.
4. Check that `site` in `astro.config.ts` is the address the site is served at: it's the production host magic links are allowed to point at.
5. If the site has its own form styles, keep them, and take from the patch's `base.scss` only what's missing (a visible focus outline and `:user-invalid` border on text fields). Keep the patch's `[hidden]` rule in `utilities.scss`, or the site's equivalent (a `[hidden]` rule with `display: none` outside any layer or in a layer after the layout classes', or with `!important` in any layer; a plain one in the base layer loses to them): the sign-in page hides its form and shows "Check your email" with the `hidden` attribute, which loses to a layout class's `display` without it, so both show at once. The pages also use the template's tokens and classes: the colors `--danger` and `--danger-alt` (the delete button and its summary) and `--gray-a6`; the button variables `--button-color`, `--button-color-hov` and `--button-text-color`, and `data-variant="secondary"`; the space scale `--space-*`; and the classes `u-guttered`, `u-card`, `u-danger`, `u-muted`, `u-break-words`, `u-step--1`, `u-step-1`, `l-column`, `l-cluster` and the `l-space-*` classes. Map each to the site's own. Missing ones fail quietly: without a danger color, the delete button turns the primary color. If the site's layout doesn't supply its header or navigation (each page builds its own, say), give the two pages the chrome its other pages have, such as the 404 page's. If its layout has no `noindex` prop, add the robots `noindex` tag to the two pages the way the site does elsewhere, or drop the prop if every page is `noindex` already. Then check the two pages in the site's design, in light and dark, including that the Account link and the buttons get the style meant for them (a site's `a[role=button]` rule may outrank its secondary-button class), and in DESIGN.md, describe forms as the template's does, in the site's terms.
6. Copy the "User Accounts" section into AGENTS.md (see below), and the two lines that mention `auth/`, `db/` and `migrations/` in its codebase overview.
7. If the person wants accounts on now, follow "Turning accounts on" in that section. It creates Cloudflare resources and needs secrets from the person: confirm before creating the databases, and ask them to put the secrets in `.env.local` and the repository's secrets.

## Adapting it

- **The site already uses Drizzle on D1:** don't copy `migrations/` or `drizzle.config.ts`. Add the template's five tables (`user`, `session`, `account`, `verification` and `rateLimit`, with their indexes) to the site's schema and the schema object it exports, point `auth.ts` and `db.ts` at it, and run the site's `drizzle-kit generate` to write a new migration after its own. Use the site's binding name and `migrations_dir` in the `db:*` scripts. If it already has a `user` or `session` table, stop and ask the person.
- **`trailingSlash` set in `astro.config.ts`:** with `'never'`, drop the trailing slash from every `/account/...` path: in the two pages (their redirects, `callbackURL` and `errorCallbackURL`), the link in `Base.astro` and the service worker's test. With `'always'`, add `skipTrailingSlashes: true` to `advanced` in `createAuth`, since the client calls `/api/auth/*` without one.
- **No Varlock:** in `auth.ts`, read `BETTER_AUTH_SECRET`, `RESEND_API_KEY` and `AUTH_EMAIL_FROM` from `env` (`cloudflare:workers`) instead of `ENV`. The dev server then gets them from `.dev.vars`, and they're set on the Worker with `wrangler secret put` rather than in the deploy jobs' `env`.
- **The Workers runtime types are loaded globally** (in `tsconfig.json`'s `types`, or `wrangler types` with the runtime): drop the `@cloudflare/workers-types` imports in `auth.ts` and `db.ts`, and the package, and use the global `D1Database`, so the two don't clash.
- **No `0024-service-worker-offline`:** the patch's change to `serviceWorkerRouting.ts` is left out. Nothing to do. A different service worker that caches pages must skip `/account/`.
- **No `0023-dev-hostname`:** `localhost` is allowed on the dev server either way.
- **A custom domain and a workers.dev address both in use:** both are allowed, as long as `site` names the custom domain.
- **The site already has server-rendered routes or middleware:** nothing in this recipe needs middleware. To have the visitor on every server-rendered request, call `getSession` in the site's middleware and put the result in `Astro.locals`, for on-demand requests only (`context.isPrerendered` is false), and type it in `App.Locals`.
- **The site uses an `env.DB` binding for something else already:** pick another name, and use it everywhere `DB` appears in the patch and this recipe: `src/db/db.ts`, the error in `src/pages/api/auth/[...all].ts`, the `db:migrate:*` scripts, the Check's commands and the AGENTS.md section, including the `wrangler.jsonc` and `wrangler.preview-db.jsonc` snippets.
- **`run_worker_first` already in `wrangler.jsonc`:** `true` runs the Worker first for every path, which covers these too. With a list, add `/api/*` and `/account/*` to it. A site whose `assets` block differs from the template's may not take the patch's change to `wrangler.jsonc`; add the setting by hand, since without it the pages answer 404 in a browser on every deploy, though `astro dev` and `curl` work.
- **Turnstile:** a site with a Turnstile widget can require it on magic-link requests with Better Auth's `captcha` plugin (`endpoints: ['/sign-in/magic-link']`), sending the token in an `x-captcha-response` header from the sign-in page's `authClient.signIn.magicLink` call. Innerhelm does this in production only, so previews and the dev server can be tested freely.
- **Another email service:** replace `sendEmail` with the service's API, keeping the dev server's printing to the terminal.
- **Names at sign-up:** the first sign-in makes an account with an empty name, which the person can set on the account page. To ask for it up front, add a name field to the sign-in page and pass `name` to `signIn.magicLink`; Better Auth uses it only when it makes the account.
- **Applying the patch:** `Base.astro`, `base.scss`, `.env.schema`, `site.ts`, `featureFlagLevels.ts` and `wrangler.jsonc` conflict where the site has changed them; keep the site's lines and add the template's. Give the Account link the class of the site's other header links (the template's is `.site-nav-link`, styled in `Base.astro`). If the site's `Base.astro` has no header, take the site's side of it whole, and put the link where the site's navigation is, keeping it behind `isFeatureEnabled('user-accounts')`, imported from `src/featureFlags.ts` by the path that works from that file. If each page builds its own navigation, add it to each. `DESIGN.md` conflicts as a whole on a site with its own: take the site's side, and add the forms entries in its terms (step 5). `scripts/init.ts` and `scripts/initSteps.ts` are left out on sites that deleted them, which is fine. A site that kept an old `scripts/init.ts` without `initSteps.ts` conflicts there: take the site's side, since the patch's change imports a file it doesn't have.

## Check

If the site's `.l-stack` layers its children, `grep -rnw 'l-stack' src/pages/account DESIGN.md` finds no column still using that name.

`pnpm check`, `pnpm test` and `pnpm build` pass with the flag at `off`. `grep WORKERS_DEV_HOST src/site.ts` names the site's own Worker and subdomain, not `tmercer`, and `site` in `astro.config.ts` is the production address: nothing else catches a wrong host until sign-in fails on a preview. `assets.run_worker_first` in `dist/server/wrangler.json` lists `/api/*` and `/account/*`. Serve the build (`pnpm exec varlock-wrangler dev`): `/account/` and `/account/sign-in/` show the site's 404 page with status 404, `/api/auth/get-session` answers 404, and the header has no Account link.

Then, with a D1 binding in `wrangler.jsonc` (a database name with no ID is enough for the dev server: `"d1_databases": [{ "binding": "DB", "database_name": "<name>-db", "migrations_dir": "migrations" }]`), the flag at `staging`, `pnpm db:migrate:local`, and `BETTER_AUTH_SECRET` set (in `.env.local`, or `BETTER_AUTH_SECRET=$(openssl rand -base64 32) pnpm dev`), check the following. Do it in a browser (Playwright, say), not with a plain `curl`: Better Auth refuses a POST without an `Origin` header matching the site (to use `curl` anyway, send `-H 'origin: http://localhost:<port>' -H 'content-type: application/json'` and a JSON body such as `{"email":"a@example.com","callbackURL":"/account/"}`). The header links to Account, `/account/` redirects to `/account/sign-in/`, and asking for a link prints an email to the dev server's output. An agent's `astro dev` usually runs detached: read the email with `pnpm exec astro dev logs` (or the dev server's output, if the site's AGENTS.md says to run it another way), and stop the server with `pnpm exec astro dev stop` when done, so it doesn't hold the port. `curl -sI http://localhost:<port>/account/sign-in/` shows `cache-control: private, no-store`, and the page has `<meta name="robots" content="noindex">`. The email's link signs in and opens `/account/`; opening it again lands on the sign-in page saying the link has expired. Saving a name survives a reload, signing out leads home and `/account/` then redirects to sign-in, and deleting the account removes its row: `pnpm exec wrangler d1 execute DB --local --command "select email from user"` no longer lists it. Undo the binding and the flag afterwards unless the person is turning accounts on. The local database in `.wrangler/` (git-ignored) can stay.

## AGENTS.md

Add this section (after the one on the service worker, if the site has it), and in the codebase overview, mention `auth/` and `db/` among `src/`'s folders and add a line for `migrations/`:

```markdown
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
```

On a site with the service worker, also add "and the account pages under `/account/`" to its section's sentence about routes that are never cached ("Server-rendered routes under `/api/` and the account pages under `/account/` are never cached"). On a site without it, end the **Code** bullet's last sentence at "a `Cache-Control: private, no-store` header". On a site that doesn't use pnpm or GitHub Actions, name its own commands and CI files.
