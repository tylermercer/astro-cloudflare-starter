---
id: 0030-varlock
title: Manage environment variables and secrets with Varlock
added: 2026-12-07
requires: [0007-type-checking, 0008-environment-helpers]
assumes: [astro, cloudflare-workers, pnpm]
opt-in: false
---

## What and why

A site's environment variables were described in three places that could drift apart: Astro's `env.schema` in `astro.config.ts` (the build flags), `example.dev.vars` (the names of the Worker's secrets, for `wrangler types`), and the real values in `.dev.vars`, `.env` files, CI and the Cloudflare dashboard. [Varlock](https://varlock.dev) replaces the first two with one committed `.env.schema`, which declares each variable with its type, whether it's required, and whether it's a secret (`@sensitive`). Varlock checks the values against it whenever the site builds, type checks or deploys, and fails with a clear message when one is missing or invalid.

It also keeps secrets away from coding agents and logs. The schema has no values, so agents can read it, and `varlock load --agent` shows them what's set with secrets redacted, instead of them reading `.env` files. Secrets are redacted from console output, and the build fails if one ends up in a page.

The pieces:

- **`.env.schema`** declares `PUBLIC_COMMIT_HASH`, `IS_PR_DEPLOY` and `CLAUDE_ENV`, which `0008-environment-helpers` declared in Astro's `env.schema`, and `ANTI_LINKROT_STRICT` from `0029-anti-linkrot` (leave it out if the site doesn't have that recipe). It also declares `CLOUDFLARE_ACCOUNT_ID`, which wrangler reads on deploy, but not `CLOUDFLARE_API_TOKEN`: `varlock-wrangler` uploads every declared variable that has a value to the Worker, so the token must stay in CI's secrets and out of `.env` (if the person keeps it in `.env` for local deploys, tell them to use `wrangler login` instead and remove it). Values come from, in rising precedence, its defaults, the git-ignored `.env` and `.env.local`, and the process environment (CI). Varlock turns every key in `.env` and `.env.local` into a variable, a secret unless the schema declares it `@public`, so each one needs declaring. It doesn't load mode files such as `.env.production`.
- **`@varlock/astro-integration`** loads the schema in `astro dev` and `astro build`. Code reads the values with `import { ENV } from 'varlock/env'`, typed from the schema (`env.d.ts` at the root, generated and git-ignored); `src/utils/env.ts` reads `ENV` instead of `astro:env/client`. In `astro dev`, only `ENV` gets the values: the Worker's `env` from `cloudflare:workers` doesn't, so server code reads variables and secrets through `ENV` too.
- **`@varlock/cloudflare-integration`** gives the Worker its values. On a server-rendered route, the built Worker reads them from a `__VARLOCK_ENV` binding and fails without it, so deploys go through `varlock-wrangler`, which wraps `wrangler deploy` and `wrangler preview` and uploads every variable that has a value (public ones as vars, secrets as Cloudflare secrets) along with `__VARLOCK_ENV`. `pnpm types` runs `varlock-wrangler types`, which generates the Worker's `Env` type from the schema, replacing `example.dev.vars`.
- **The Varlock agent skill** (`.agents/skills/varlock`, linked from `.claude/skills/varlock`) tells agents how to work with it safely.

`.dev.vars` goes away: Varlock gives the dev server its values, and Varlock's Cloudflare docs say to delete `.dev.vars`, which would clash with it. Its values move to `.env.local`.

Secrets set in the Cloudflare dashboard, with `wrangler secret put`, or in the Previews settings (`0011-pr-deploy-workflow`) stay on the Worker after a `varlock-wrangler` deploy, but `ENV` doesn't see them: it reads only `__VARLOCK_ENV`. So every secret the site reads has to be in the schema and in the deploy job's environment.

Varlock's credential proxy and sandboxing are left out: they're for giving an untrusted process (such as an agent) API access without letting it read the key, and the template has no runtime secrets for one to use.

## Already has it?

The site has a `.env.schema`, `varlock` in `package.json`, and `@varlock/astro-integration` in its Astro config's integrations, and its deploys (workflows, a `deploy` script, a Workers Builds deploy command) run `varlock-wrangler`. If deploys still run plain `wrangler`, apply Steps 9 and 10. If it uses Varlock without the Astro integration (only `varlock run`, say), record `applied-differently`.

## Reference files

- `.env.schema`: the variables, with the root decorators (`@defaultSensitive=true`, `@defaultRequired=infer`, `@generateTsTypes`)
- `astro.config.ts` (`astro.config.mjs` on some sites): `varlock()` first in `integrations`, and no `env` block
- `package.json`: the `types` script and the `varlock`, `@varlock/astro-integration` and `@varlock/cloudflare-integration` dependencies
- `src/utils/env.ts`: reads `ENV` from `varlock/env`
- `src/utils/buildEnv.ts`, `src/cloudflare-workers.d.ts`: comments only
- `tests/mocks/varlock-env.ts` and the `varlock/env` alias in `vitest.config.ts`: stand in for `ENV` in tests, replacing `tests/mocks/astro-env-client.ts`
- `.gitignore`: `/env.d.ts` and `.env.*.local`
- `.github/workflows/prod.yml` and `.github/workflows/pr-deploy.yml`: the job-level `env`, and the deploy steps' `varlock-wrangler`
- `.agents/skills/varlock/`, `.claude/skills/varlock` (a symlink) and `skills-lock.json`: the agent skill
- `README.md`: the "Environment variables and secrets" section

## Steps

Don't read `.env*` or `.dev.vars*` files at any point (other than `.env.schema`), and don't run Varlock commands that print raw values: use `pnpm exec varlock load --agent`, which redacts secrets.

1. **Check Node:** Varlock needs Node 22.3 or later. If `.nvmrc`, `engines` in `package.json` or the workflows' `node-version` name an older one, ask the person before raising it.
2. **Ignore the local env files first:** make sure `.gitignore` ignores `.env`, `.env.local` and `.env.*.local` (add any that `git check-ignore -q <name>` says aren't), and add `/env.d.ts`, so no step below leaves a secrets file that could be committed.
3. **List the site's variables** from Astro's `env.schema`, `example.dev.vars`, `vars` in `wrangler.jsonc`, the workflows' `env:` blocks, and the code that reads `import.meta.env`, `astro:env/*`, `process.env` or `env.` from `cloudflare:workers`. Don't open `.env`, `.env.local` or `.dev.vars` to list their keys, not even with `sed` or `grep`: step 6's `varlock load --agent` lists every key Varlock loads, with its value redacted, after step 4 has moved `.dev.vars` into `.env.local`. Varlock doesn't load mode files such as `.env.production` or `.env.development`, which Vite did (a plain `astro build` read `.env.production`), so ask the person which keys those set (see Adapting it). Ask the person which plain-text variables are set on the Worker in the Cloudflare dashboard, and list those too: `varlock-wrangler deploy` passes `--keep-vars=false`, so each deploy removes vars the schema doesn't have (overriding `keep_vars: true` in `wrangler.jsonc`). Leave out variables that only CI tools read: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are wrangler's own credentials. If one of them is in `.env` or `.env.local`, ask the person to move it out (to their shell, or use `wrangler login`): Varlock would make it a secret and upload it to the Worker on a local deploy. Show the person the list, saying which you take to be secrets, and have them confirm it.
4. **Move `.dev.vars` to `.env.local`.** If the site has a `.dev.vars` and no `.env.local`, rename it (`mv .dev.vars .env.local`): both are dotenv files, and moving one doesn't read it. If both exist, ask the person to merge `.dev.vars` into `.env.local` and delete it, and the same for any `.dev.vars.<env>` files. Git worktrees made before this change keep a dangling `.dev.vars` link: tell the person to re-run `pnpm worktree setup` in each, if the site has that script, after deleting the link. Don't run `varlock init` in the site: it drafts a schema from the `.env*` files it finds, which would read them. Copying the template's schema (step 5) does the same job.
5. **Write `.env.schema`** from the template's, keeping its header and root decorators. Add the template's three variables, with their comments and decorators, and each variable from step 3. Mark every secret `@sensitive`, and `@required` if the site can't build or run without it. Give public ones `@public`, a type where one fits (`@type=boolean`, `@type=url`), and a default where the old schema had one. Leave out variables the site doesn't set itself, such as `DEV` (Vite sets it) and `PR_DEPLOY_DEMO_PATH` (the PR workflow reads it from `.env.pr-deploy.*` files, which Varlock doesn't load).
6. **Install Varlock and its integrations:** `pnpm add varlock@^1.25.0 @varlock/astro-integration@^1.4.6 @varlock/cloudflare-integration@^1.6.4`. Add `varlock()` (imported from `@varlock/astro-integration`) first in `integrations` in the Astro config, and remove its `env` block and the `envField` import. Then run `pnpm exec varlock load --agent`: the keys it prints should be the schema's, less optional ones with no value (such as `PUBLIC_COMMIT_HASH` locally). A key that isn't in the schema came from `.env` or `.env.local`; declare it, or have the person remove it (a site's `.env.local` often holds old tokens no code reads, and a local `varlock-wrangler deploy` would upload every one of them to the Worker). Show the person the keys found this way, as in step 3, before declaring or removing them. Redaction hides each secret's length, so you can't tell a placeholder from a real value: ask the person whether any secret in `.env.local` is a short placeholder (`foo`, `x`, `test`), and if so to give it a real value, or a long random string if the site doesn't need a working one locally. Varlock rejects one-character secrets, and fails the build when a secret's value appears in a page, so `foo` fails any page with "footer" in it. If `pnpm build` fails with `DETECTED LEAKED SENSITIVE CONFIG - <KEY>` on a page that doesn't print that secret, its local value is too short or too common.
7. **Switch the code to `ENV`:** in `src/utils/env.ts`, import `ENV` from `varlock/env` and read `ENV.CLAUDE_ENV` and `ENV.IS_PR_DEPLOY`. Change any other `astro:env/client` or `astro:env/server` imports the same way (`getSecret('X')` becomes `ENV.X`). Change reads of variables and secrets through `env` from `cloudflare:workers` (`env.RESEND_API_KEY`) to `ENV.RESEND_API_KEY`: in `astro dev`, Varlock gives values only to `ENV`. Keep `env` for real bindings (KV, D1, R2, `ASSETS`, `IMAGES`). `import.meta.env.PUBLIC_*` still works and can stay. Copy the comment changes in `buildEnv.ts`, and in `cloudflare-workers.d.ts` if the site has it.
8. **Tests and types:** copy `tests/mocks/varlock-env.ts`, with a value for each variable code that tests import reads, and in `vitest.config.ts` replace the `astro:env/client` alias with the `varlock/env` one. Move the values from `tests/mocks/astro-env-client.ts` and, if the site has one, `tests/mocks/astro-env-server.ts` (and its `astro:env/server` alias) into the mock's `ENV`, delete them, and change any `vi.mock('astro:env/client', ...)`, or `vi.stubEnv`/`import.meta.env` assignments for a variable now read through `ENV`, to `vi.mock('varlock/env', ...)`. Change the `types` script from `wrangler types` to `varlock-wrangler types`, dropping `--env-file example.dev.vars` and keeping its other flags: the template's is `varlock-wrangler types --include-runtime=false`, but a site that type checks with the Workers runtime types (see `0028-cloudflare-workers-types`) leaves that flag out, or `D1Database` and the like stop resolving. If scripts run `wrangler types` themselves (`"dev": "wrangler types && astro dev"`), change them to `pnpm types`. Then delete `example.dev.vars` (`git rm`).
9. **Deploys:** in each deploy workflow the site has, move the variables the build step sets (`PUBLIC_COMMIT_HASH`, `IS_PR_DEPLOY`) to the job's `env`, as the template does, so the deploy uploads the same values the build used. Leave variables only the build reads on the build step, such as `ANTI_LINKROT_STRICT` from `0029-anti-linkrot`: the deploy doesn't need them. If a job builds and deploys more than once with different values (a staging and a pre-prod preview, say), keep variables with one value for the whole job (such as `PUBLIC_COMMIT_HASH`) in the job's `env`, and set only the ones that differ on each build step and its deploy step. Any `@required` one must also be set for the job's check and test steps. `--var NAME:value` on a wrangler command no longer reaches code that reads `ENV`, which reads only `__VARLOCK_ENV`: set the variable in that step's `env` (or before the command, `IS_PR_DEPLOY=true varlock-wrangler dev`) and drop the flag. Change `wrangler deploy` to `varlock-wrangler deploy`, and `wrangler preview` (or `wrangler versions upload`) to the same with `varlock-wrangler`, keeping their flags. Do the same in `package.json` scripts, such as a `"deploy": "wrangler deploy"`, and change a script that serves the build with `wrangler dev` to `varlock-wrangler dev`. If the site has `0013-pr-demo-path` at revision 3 or later, check that the preview's deploy step loads the branch's file (`PR_ENV_FILE`) as the build step does, drop any `--var` flags that recipe added, and change its AGENTS.md section to that recipe's text: the variables now reach the Worker too.
10. **Secrets in CI:** for each secret in the schema, ask the person to add it as a GitHub Actions secret, and pass it in the deploy jobs' `env` (`RESEND_API_KEY: ${{ secrets.RESEND_API_KEY }}`). `pnpm check` loads the schema too, so a `@required` secret missing from a job fails it. If previews should get different values (a test API key), use a different GitHub secret in `pr-deploy.yml`. Don't pass a CI value to an item that has a default or a type (`@type=boolean`, `@type=url`) from a secret or variable that may be unset: GitHub gives an empty string for one that isn't set, and an empty value overrides the default and fails validation. Leave it out where the default is right (a public site key, say); where CI sometimes needs to override it, fall back to the default in the expression (`${{ vars.X || 'false' }}`). `ANTI_LINKROT_STRICT` can come straight from `vars` because its item has neither. If the site gets pull requests from Dependabot or forks, which get no Actions secrets, leave a secret optional unless the build needs it, or add it as a Dependabot secret too. Tell the person that the secrets already on the Worker stay there but `ENV` doesn't read them, and ask whether to delete them once the deploy works.
11. **Agent skill:** run `npx skills add dmno-dev/varlock -y`, which installs it in `.agents/skills/varlock`, links it for Claude Code and records it in `skills-lock.json` (creating that file if the site has none). If the patch already added these files, run it anyway to make sure they're current.
12. **README:** add the template's "Environment variables and secrets" section if the site's README describes its features.

## Adapting it

- **The site has no `astro:env` schema or `0008-environment-helpers` form of its own** (it reads `import.meta.env` directly): declare the variables in `.env.schema` all the same, and switch the reads to `ENV` where the person agrees.
- **The site's `.gitignore` ignores `.env*` as a pattern:** add `!.env.schema` after it, so the schema is committed. If its `.claude/settings.json` denies reading `.env*` (rather than the specific files `0003-claude-settings-deny-env` lists), narrow it so `.env.schema` is readable: a deny rule beats an allow rule. If it has no deny list at all, drop "and `.claude/settings.json` denies reading them" from the AGENTS.md text below.
- **Values in `.env.development` or `.env.production`:** Varlock doesn't load them. Don't read them: ask the person for their keys and whether the file is committed. Values from a committed file, which CI builds used, go in the schema as defaults or in the workflows' `env`. Values from an uncommitted one go in `.env.local`: have the person move them, or append the file without printing it (`cat .env.production >> .env.local`). Then `git rm` the committed file, or delete the uncommitted one. Or set up `@currentEnv` as [Varlock's environments guide](https://varlock.dev/guides/environments/) describes.
- **The site has its own root `env.d.ts`:** Varlock would overwrite it. Move its contents to `src/` first.
- **`tsconfig.json`'s `include` doesn't cover the root** (it lists only `src`): add `env.d.ts`, or `ENV` won't have the schema's types.
- **Vars in `wrangler.jsonc`:** move them into `.env.schema` as `@public` items with their values as defaults, and delete them from `wrangler.jsonc`, so a variable isn't set in two places. The same goes for `vars` under `previews` (or an `env` block): `ENV` doesn't see them, so set preview-only values in the preview workflow's `env` instead.
- **Deploys through Workers Builds** (Cloudflare's CI) instead of GitHub Actions: set the deploy command in the dashboard to `pnpm exec varlock-wrangler deploy`, and the non-production branch deploy command to `pnpm exec varlock-wrangler versions upload`, and put the secrets under the build's variables.
- **Secrets from a secrets manager** (1Password, Infisical, AWS and others): Varlock has plugins that load them from the schema, so CI needs only the manager's token. See [Varlock's secrets guide](https://varlock.dev/guides/secrets/). Ask the person before adding one.
- **Telemetry:** Varlock sends anonymous usage data unless turned off. If the person doesn't want that, set `VARLOCK_TELEMETRY_DISABLED=true` in the workflows' `env`, and run `pnpm exec varlock telemetry disable` on their machine.
- **A fully static site:** if its build has no Worker script (`dist/client/wrangler.json` has no `main`, as in the template), there's no code to read `__VARLOCK_ENV`, so plain `wrangler deploy` would still work. Switch to `varlock-wrangler` anyway, so the site's first server-rendered route doesn't fail in production. If the build does have a Worker script, it fails on any request that reaches it (such as a missing page) without `__VARLOCK_ENV`, so `varlock-wrangler` is required.
- **`keep_vars: true`, or vars set in the dashboard:** `varlock-wrangler deploy` passes `--keep-vars=false`, so each deploy removes them. Declare them in `.env.schema` first (step 3).

## Check

- `pnpm check`, `pnpm test` and `pnpm build` pass, and so do `IS_PR_DEPLOY=true pnpm build` and `pnpm dev` (the home page loads).
- `pnpm exec varlock load --agent` exits 0 and prints exactly the schema's keys (unset optional ones are left out); secrets appear redacted (`"su▒▒▒▒▒"`), never in full.
- After `pnpm build`, `pnpm exec varlock-wrangler deploy --dry-run` prints `Deploying with varlock: N vars, M secrets`, with M the number of secrets set locally, and lists `__VARLOCK_ENV` and each public variable that has a value.
- `git ls-files --error-unmatch .env.schema` succeeds; `git check-ignore -q .env.local` succeeds; `git status --short` lists no `.env*` file other than `.env.schema`.
- `grep -rn "astro:env" src tests vitest.config.*` and `grep -n "envField" astro.config.*` find nothing; `example.dev.vars`, `.dev.vars`, `tests/mocks/astro-env-client.ts` and `tests/mocks/astro-env-server.ts` don't exist.
- `grep -rnE '(^|[[:space:]"])wrangler (deploy|preview|versions upload|dev|types)' .github/workflows package.json` finds nothing (`varlock-wrangler` commands don't match), and neither does `grep -rn -- '--var ' .github/workflows package.json`.
- `wrangler.jsonc` has no `vars` key at any level (top level, `previews` or an `env` block).
- `grep -rn "cloudflare:workers" src` lists the files that import `env`; none reads a variable declared in `.env.schema` through it.
- After `pnpm build`, `pnpm exec varlock-wrangler dev` serves `/` with 200, and `curl -i localhost:8787/no-such-page` returns 404 with the site's 404 page, not a 500. If the site has a server-rendered route that reads a variable, load it in `pnpm dev`, here and in the PR preview.
- After the change merges, the PR preview and production deploys succeed, their pages load, and a missing page returns the 404 page.

## AGENTS.md

In the "Secrets" section, replace the bullet with these two:

```markdown
- **Don't read env files**: `.env*` and `.dev.vars` hold secrets, and `.claude/settings.json` denies reading them. The exception is `.env.schema`, which holds no values and is safe to read and edit: it lists every variable (see Environment Variables below).
- **Check values with `pnpm exec varlock load --agent`**, which prints the resolved variables as JSON with secrets redacted. Don't run Varlock commands that print raw values (`varlock load --format env`, `shell`, `json` or `json-full` without `--agent`, `varlock reveal`, `varlock printenv`), and never put a secret's value in code, a commit or a chat. If a secret needs setting, ask the person to put it in `.env.local`.
```

In "Verifying Work", replace the paragraph about `example.dev.vars` with:

```markdown
After changing `.env.schema`, also run `pnpm exec varlock load --agent`, which fails if a variable is missing or invalid.
```

Add a section before "Environments":

```markdown
## Environment Variables

[Varlock](https://varlock.dev) manages the site's environment variables; its agent skill is in `.agents/skills/varlock`. `.env.schema` declares every one of them, with its type, whether it's required and whether it's a secret, and is the only place to declare one: Astro's `env.schema` isn't used, and `pnpm types` (`varlock-wrangler types`) generates the Worker's `Env` type from it. Values come from, in rising precedence, `.env.schema`'s defaults, the git-ignored `.env` and `.env.local`, and the process environment (where CI sets them). Varlock turns every key in `.env` and `.env.local` into a variable, a secret unless `.env.schema` declares it `@public`, so each key there should be declared; keep tool credentials such as `CLOUDFLARE_API_TOKEN` out of them. Mode files such as `.env.production` aren't loaded. There's no `.dev.vars`: Varlock gives the dev server its values, and a `.dev.vars` file would clash with it.

- **Reading them:** `import { ENV } from 'varlock/env'` gives typed values (booleans are booleans), on the server and, for `@public` items, in client code. Varlock writes their types to `env.d.ts` (git-ignored) whenever it loads the schema.
- **Adding one:** declare it in `.env.schema` with a comment saying what it's for. Items are secrets unless marked `@public`; mark each secret `@sensitive` too, and `@required` if the site can't run without it. A secret that a pull request's checks need must also be set in CI (in the workflows' `env`, from a GitHub secret), or left optional. Add a value for the test mock in `tests/mocks/varlock-env.ts` if code that tests import reads it. Server code reads it through `ENV` too, not `env` from `cloudflare:workers`: in `astro dev`, only `ENV` gets the values. Give a secret a real value in `.env.local`, or a long random string if the site doesn't need a working one locally, not a placeholder such as `foo`: Varlock fails the build when a secret's value appears in a page. In a workflow, don't set an item that has a default or a type (`@type=boolean`, `@type=url`) from a secret or variable that may be unset: GitHub passes an empty string, which overrides the default and fails validation.
- **Cloudflare credentials:** `CLOUDFLARE_ACCOUNT_ID` is declared, since wrangler reads it on deploy. `CLOUDFLARE_API_TOKEN` isn't, and must never be in `.env` or `.env.local`: Varlock would upload it to the Worker. It lives only in CI's secrets; locally, `wrangler login` replaces it.
- **Serving the build locally:** after `pnpm build`, run `pnpm exec varlock-wrangler dev`, not `wrangler dev`, which doesn't give the Worker its variables.
- **On deploy**, `varlock-wrangler` uploads every variable that has a value to the Worker, the public ones as vars and the secrets as secrets, along with `__VARLOCK_ENV`, which `ENV` reads. Secrets set in the Cloudflare dashboard or with `wrangler secret put` stay on the Worker, but `ENV` doesn't see them, so a secret the site reads must be in `.env.schema` and set in the deploy job's environment.
```

In "Environments", replace the last two sentences with:

```markdown
In `astro.config.ts`, use `src/utils/buildEnv.ts` instead: `env.ts` reads `import.meta.env.DEV`, which isn't set while the config loads. Environment variables are declared in `.env.schema` (see Environment Variables).
```

In "CI and Deploys", change `wrangler preview --name` to `varlock-wrangler preview --name`, and add after that paragraph:

```markdown
Both deploy with `varlock-wrangler`, never plain `wrangler deploy` or `wrangler preview`: it uploads the variables in `.env.schema` along with the Worker, and a server-rendered route's Worker fails without them. The variables CI sets are in each job's `env`, so the build and the deploy see the same values.
```

In "Working in Git Worktrees", change "the untracked `.env*` and `.dev.vars` files" to "the untracked `.env*` files (such as `.env.local`)". In the directory list, describe `tests/` as "the mocks Vitest uses for modules that only exist in a build (`varlock/env`)", if the site's AGENTS.md describes it.

Then search the site's AGENTS.md for `astro:env`, `envField`, `.dev.vars` and `wrangler types`, and update what's left outside the text above (notes on Vitest's mocks, or on which env module to import where) to `varlock/env` and `.env.schema`.
