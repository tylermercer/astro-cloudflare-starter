---
id: 0010-production-workflow
title: Deploy production from its own workflow, after type checking and tests
added: 2026-12-03
requires: [0007-type-checking]
assumes: [astro, cloudflare-workers, github-actions, pnpm]
opt-in: false
---

## What and why

Sites made from older versions of the template have one workflow (`.github/workflows/main.yml`) that deploys both `main` and pull requests, with `if:` conditions on each step, and that deploys without running tests or type checks. This recipe moves production into its own `prod.yml`, which:

- runs `pnpm check` and `pnpm test` before building, so a broken `main` doesn't deploy;
- deploys with `wrangler deploy --strict`, which stops rather than overwrite settings made in the Cloudflare dashboard that `wrangler.jsonc` doesn't know about;
- runs one deploy at a time (`concurrency: production`), never cancelling one partway through;
- reads the Node version from `.nvmrc`;
- keeps the daily rebuild as a commented-out `schedule` trigger, since most sites don't need it.

`main.yml` is left handling pull requests only; `0011-pr-deploy-workflow` replaces it.

## Already has it?

A workflow that runs on pushes to `main` and only deploys production, running type checks and tests before the build.

## Reference files

- `.github/workflows/prod.yml`
- `.github/workflows/main.yml`: the `push` and `workflow_dispatch` triggers and the production deploy step removed
- `scripts/init.ts`, `scripts/initSteps.ts`: `removeRepoGuard` (template only; see Adapting it)

## Steps

1. Copy `prod.yml`. Then carry over from the site's `main.yml`: the build step's `env` (secrets and variables the build needs), any extra steps the site added to its build (such as a search index or post-build script), and its cache paths if they differ.
2. If the site's `main.yml` has an uncommented `schedule` trigger, move it to `prod.yml`.
3. In `main.yml`, remove the `push` (and `schedule`, `workflow_dispatch`) triggers and the production deploy step, and remove `github.event_name == 'pull_request'` conditions that are now always true.
4. If `package.json` has no `check` script, apply `0007-type-checking` first, or leave out the type check step and say so.
5. Update the README or AGENTS.md if they mention `main.yml` deploying production or a daily build.

## Adapting it

- **The template's `if: github.repository == ...` guard** stops workflows in the template repo from running in new repos before `init.ts` sets them up. Leave it out of the site's copy.
- **`.nvmrc` missing:** keep the site's `node-version` instead of `node-version-file`.
- **The site deploys with `npx wrangler`:** `pnpm exec wrangler` uses the wrangler version in the lockfile.

## Check

`python3 -c "import yaml; yaml.safe_load(open('.github/workflows/prod.yml'))"` parses (or `actionlint`, if installed, passes). Locally, `pnpm check && pnpm test && pnpm build` passes, since the workflow runs the same steps. After merging, the Actions tab shows the "Production Deployment" run deploying.

## AGENTS.md

Add a section:

```markdown
## CI and Deploys

`.github/workflows/prod.yml` deploys each push to `main` to production, after `pnpm check` and `pnpm test` pass.
```
