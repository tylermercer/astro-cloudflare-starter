---
id: 0006-astro-sessions-off
title: Turn off Astro sessions so Workers Previews can deploy
added: 2026-12-03
requires: []
assumes: [astro, cloudflare-workers]
opt-in: false
---

## What and why

Unless told otherwise, the Cloudflare adapter configures Astro sessions with a `SESSION` KV binding and writes it into the built wrangler config. Workers Previews (`wrangler preview`, used for PR deploys from `0011-pr-deploy-workflow` on) don't inherit production bindings, so a preview deploy fails on the binding. Sites that don't use `Astro.session` don't need it: `session: false` at the top level of the Astro config removes it.

## Already has it?

`astro.config` has `session: false` at the top level, and the built wrangler config (`dist/client/wrangler.json` or similar) has no `SESSION` binding. Or the site uses sessions and gives previews their own KV namespace under `previews` in its wrangler config: record `applied-differently`.

## Reference files

- `astro.config.mjs`: `session: false` and its comment

## Steps

1. Check the site's Astro version (`pnpm list astro`). `session: false` needs Astro 7.2 or later: 7.0 and 7.1 reject it with "Expected type object, received boolean". On an older Astro, apply `0015-upgrade-to-astro-7-4` first.
2. Check whether the site uses sessions: search `src/` for `Astro.session` and `context.session`. If it does, stop and ask the person (see below).
3. Add `session: false` at the top level of the config, with the template's comment.
4. If the site has a script that strips the `SESSION` binding from the built wrangler config after the build (some sites have `scripts/fix-wrangler-config.js`), remove it and its call from the `build` script: `session: false` makes it unnecessary. Check the build output before and after to be sure nothing else it did is lost.

## Adapting it

- **`session: false` passed to the adapter** (`cloudflare({ session: false })`) instead of the top level doesn't remove the binding. Move it.
- **The site uses sessions:** keep them, and add a KV namespace for previews: create one (`npx wrangler kv namespace create SESSION_PREVIEW`) and list it under `previews.kv_namespaces` with the binding `SESSION`. Record `applied-differently`.

## Check

`pnpm build`, then `grep -c SESSION dist/client/wrangler.json` prints 0 (or the file has no `SESSION` binding outside `previews`, if the site uses sessions). `pnpm test` passes.

## AGENTS.md

Add to a "Known Gotchas" list:

```markdown
- **Astro sessions are off** (`session: false` in `astro.config.mjs`), because the Cloudflare adapter's `SESSION` KV binding stops Workers Previews from deploying. To use sessions, turn them back on and give previews their own KV namespace under `previews` in `wrangler.jsonc`.
```
