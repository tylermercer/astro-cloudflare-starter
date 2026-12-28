---
id: 0011-pr-deploy-workflow
title: Deploy pull requests as Workers Previews from their own workflow
added: 2026-12-03
requires:
  [0006-astro-sessions-off, 0007-type-checking, 0008-environment-helpers, 0010-production-workflow]
assumes: [astro, cloudflare-workers, github-actions, pnpm]
opt-in: false
---

## What and why

After `0010-production-workflow`, `main.yml` still deploys pull requests the old way. This recipe replaces it with `pr-deploy.yml`, which:

- **Deploys with `wrangler preview`** (Workers Previews) instead of `wrangler versions upload --preview-alias`. The old command looks up the account's workers.dev subdomain, which a Worker-scoped API token can't do, and gives no preview URL to Workers that have Durable Objects. Previews can also have their own vars and bindings, under `previews` in `wrangler.jsonc`.
- **Reads the preview URL from wrangler's JSON output**, instead of building it from the branch name and a hardcoded account subdomain.
- **Runs `pnpm check` and `pnpm test`**, like production.
- **Builds with `IS_PR_DEPLOY=true`**, so `isPrDeploy` (from `0008-environment-helpers`) is true and `staging` feature flags are on.
- **Cancels the previous run** when a new commit is pushed, and also runs when a PR is reopened.
- **Reports the PR's own commit**, not the merge commit GitHub checks out.

Workers Previews were in private beta when this recipe was written; see Adapting it.

## Already has it?

A pull request workflow that deploys with `wrangler preview` and gets the URL from wrangler's output, and builds with `IS_PR_DEPLOY=true`. A site still on `versions upload` because its account can't use Previews: record `applied-differently`.

## Reference files

- `.github/workflows/pr-deploy.yml`
- `wrangler.jsonc`: `"preview_urls": true`

## Steps

1. Check that the site has `session: false` in its Astro config (`0006-astro-sessions-off`). Without it, preview deploys fail on the `SESSION` binding.
2. Rename the site's `main.yml` to `pr-deploy.yml` (`git mv`), then replace its contents with the template's, carrying over the build step's `env` and any extra build steps the site's version had. Leave out the parts that later recipes add, unless the site already has them:
   - the "Record workflow start time" and "Calculate pipeline duration" steps, and the comment's "Pipeline duration" row (`0012-pr-deploy-duration`);
   - the `env_file` and `demo_path` lines in "Extract variables", the `PR_ENV_FILE` lines in the build and deploy steps, and `demo_path` in the comment's "Preview" row (`0013-pr-demo-path`);
   - the `pnpm prune-assets-cache` line in "Build site" (`0014-prune-assets-cache`);
   - the "Check formatting" step (`0032-format-on-commit`): keep it only if the site has that recipe and its existing files are formatted.
3. Add `"preview_urls": true` to `wrangler.jsonc`, with its comment.
4. If the site has bindings (KV, D1, R2, Durable Objects), decide with the person whether previews should use separate resources, and list them under `previews` in `wrangler.jsonc`. Previews don't inherit production's bindings.
5. Previews don't get production's secrets either. If the site has any (`example.dev.vars` lists them), ask the person to set the ones previews need in the Previews base configuration, with `npx wrangler preview base-config secret put <NAME>` (and test values where production's shouldn't be used). Each new Preview copies them when it's created; Previews that already exist keep what they had. Without them, forms and API routes that use the secrets fail on previews.
6. Update the README and AGENTS.md where they mention `main.yml` or how PRs deploy.

## Adapting it

- **The account can't use Workers Previews** (the deploy fails with an error about Previews or the beta): keep `pnpm exec wrangler versions upload --preview-alias "${PREVIEW_NAME}"`, with an API token that can read the account's workers.dev subdomain, and build the URL as `https://<preview-name>-<worker-name>.<subdomain>.workers.dev`. Keep the other changes. Record `applied-differently`.
- **The build needs the preview's URL** (for absolute URLs, such as OG images or `site` in the Astro config): it's known before deploying. A Preview's workers.dev URL is `https://<preview-name>-<worker-name>.<subdomain>.workers.dev`, where `<preview-name>` is the name the workflow passes to `wrangler preview --name` and `<subdomain>` is the account's workers.dev subdomain. Build it in "Extract variables", keeping the subdomain in a repository variable (the Worker-scoped token can't look it up), and pass it to the build. Check it against the URL wrangler prints after the first deploy.
- **No `lib` submodule:** remove `submodules: recursive` from the checkout step. Keep it if the site has `lib`, since the build imports it.
- **The site sets `workers_dev: false`** (it's served only on a custom domain): keep `"preview_urls": true`; previews still get workers.dev URLs.
- **The PR comment had other rows** (such as a demo path from `0013-pr-demo-path`): keep them.

## Check

`python3 -c "import yaml; yaml.safe_load(open('.github/workflows/pr-deploy.yml'))"` parses. `IS_PR_DEPLOY=true pnpm build` passes, and the built `wrangler.json` (in `dist/client/`) has no `SESSION` binding. The real test is a pull request: the "PR Deployment" run should finish and comment a working preview URL.

## AGENTS.md

Add to the "CI and Deploys" section:

```markdown
`.github/workflows/pr-deploy.yml` runs the same checks on each pull request, builds it with `IS_PR_DEPLOY=true`, deploys it as a Workers Preview named after the branch (`wrangler preview --name`), and comments the preview URL on the PR. Use `wrangler preview`, not `wrangler versions upload --preview-alias`, which a Worker-scoped API token can't run.
```
