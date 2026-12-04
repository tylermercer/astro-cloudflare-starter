---
id: 0008-environment-helpers
title: Add typed environment variables and helpers for where the code is running
added: 2026-12-03
requires: [0007-type-checking]
assumes: [astro]
opt-in: false
---

## What and why

Code often needs to know where it's running: show a banner on PR previews, skip analytics in development, build less when an agent is checking its work. This recipe declares the environment variables the template uses in Astro's typed `env.schema`, and adds helpers that answer "where am I?" in one place:

- **`src/utils/env.ts`**, for client scripts, server rendering and tests: `appMode` (`'local' | 'claude' | 'pr' | 'production'`) and the booleans `isLocalDev`, `isClaudeEnv`, `isPrDeploy` and `isProduction`. It reads `astro:env/client`.
- **`src/utils/buildEnv.ts`**, for `astro.config.mjs`, where `astro:env` doesn't exist yet: `isPrDeployBuild()` and `isClaudeBuild()`, read from `process.env`.

The schema declares `PUBLIC_COMMIT_HASH`, `IS_PR_DEPLOY` (set by the PR deploy workflow) and `CLAUDE_ENV` (set by agents building to check their work). `0009-feature-flags` builds on these.

## Already has it?

`astro.config` has an `env.schema` declaring `IS_PR_DEPLOY` and `CLAUDE_ENV` (or the site's equivalents), and there's a module that derives the current environment from them. Sites made from older versions of other templates may have `isProduction`/`isPreviewEnv` helpers: if they cover local, PR deploy and production, record `applied-differently`.

## Reference files

- `astro.config.mjs`: `env.schema`
- `src/utils/getAppMode.ts` and its test: the decision, as a pure function
- `src/utils/env.ts`: the helpers, for everywhere except the Astro config
- `src/utils/buildEnv.ts` and its test: the helpers for the Astro config
- `tests/mocks/astro-env-client.ts` and the `astro:env/client` alias in `vitest.config.ts`: lets tests import modules that use `astro:env/client`

## Steps

1. Add the three fields to `env.schema` (creating `env: { schema: {} }` if needed, and importing `envField` from `astro/config`), with the template's comments.
2. Copy `getAppMode.ts`, `env.ts` and `buildEnv.ts` with their tests into the site's utils folder.
3. Copy the mock and add the alias to `vitest.config.ts`. If the site's tests already mock `astro:env/client`, add the three variables to that mock instead.
4. Replace the site's own checks of these variables (`import.meta.env.IS_PR_DEPLOY`, `process.env.CLAUDE_ENV` outside the config, and so on) with the helpers, if the person agrees.

## Adapting it

- **The site has other modes** (such as a drafts preview build, `IS_PREVIEW`): add them to `AppMode` and `getAppMode` in the right priority order, with tests, and to the schema. Record `applied-differently`.
- **The site declares secrets in `env.schema`** already: keep them, adding these fields alongside.
- **`PUBLIC_COMMIT_HASH`** is for the template's commit hash logging (`lib/logCommitHash`, which CI sets it for), which has no recipe of its own. Leave it out if the site doesn't log its commit, or already does it another way (such as a Vite `define`).
- **`tests/` belongs to another test runner** (such as Playwright's end-to-end tests): put the mocks where that runner won't collect them, such as `test-mocks/`, and point the alias there. In `tests/mocks/`, Playwright skips them only because their names don't end in `.spec.ts` or `.test.ts`.

## Check

`pnpm check`, `pnpm test` and `pnpm build` pass. `IS_PR_DEPLOY=true pnpm build` also passes.

## AGENTS.md

Add a section:

```markdown
## Environments

`src/utils/env.ts` says where the code is running: `appMode` is `local` (`astro dev`), `claude` (a build with `CLAUDE_ENV=true`), `pr` (a pull request's preview deploy, built with `IS_PR_DEPLOY=true`) or `production`, and `isLocalDev`, `isClaudeEnv`, `isPrDeploy` and `isProduction` are shorthands. Use them rather than reading env vars directly. In `astro.config.mjs`, use `src/utils/buildEnv.ts` instead: the `astro:env` modules that `env.ts` reads don't exist while the config loads. Environment variables are declared in `env.schema` in `astro.config.mjs`.
```
