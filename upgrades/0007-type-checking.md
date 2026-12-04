---
id: 0007-type-checking
title: Add type checking with astro check and generated Worker types
added: 2026-12-03
requires: []
assumes: [astro, pnpm]
opt-in: false
---

## What and why

Astro builds don't type check, so type errors only surface in an editor, if at all. This recipe adds `pnpm check` (`astro check`), which checks `.astro`, `.ts` and `.tsx` files, and `pnpm types` (`wrangler types`), which generates `worker-configuration.d.ts` with an `Env` type for the bindings and secrets in `wrangler.jsonc`.

It generates only `Env`, not the Workers runtime types (`--include-runtime=false`). Those declare some of the same globals as the browser's DOM types, differently: with them, ordinary DOM code such as `document.head.append(meta)` fails to type check, because the runtime's HTMLRewriter `Element` replaces the DOM's. Server code imports bindings and Workers APIs from `cloudflare:workers`. The Cloudflare adapter doesn't declare that module (its types only add the runtime to `App.Locals`), so `import { env } from "cloudflare:workers"` doesn't type check until the site declares the module, as `0028-cloudflare-workers-types` does. `0010-production-workflow` and `0011-pr-deploy-workflow` run `pnpm check` in CI.

`wrangler types` reads secret names from an env file. It's pointed at a committed `example.dev.vars` with placeholder values, not anyone's real `.dev.vars`, so the generated types are the same for everyone and in CI. (The file isn't called `.dev.vars.example` because `0003-claude-settings-deny-env` stops agents reading `.dev.vars.*`, and agents need to add new secrets to it.)

## Already has it?

`package.json` has a script that runs `astro check`, and `wrangler types` runs somewhere (a script, or before `dev`/`check`); `worker-configuration.d.ts` is gitignored.

## Reference files

- `package.json`: the `types`, `check` and `dev` scripts, and the `@astrojs/check`, `typescript` and `@types/bun` dev dependencies
- `example.dev.vars`: placeholder secrets for `wrangler types`
- `.gitignore`: `worker-configuration.d.ts`
- `tsconfig.json`: `lib` added to `exclude`

## Steps

1. `pnpm add -D @astrojs/check typescript@^6`. `astro check` doesn't work with TypeScript 7 yet: it relies on an API that TypeScript's native compiler doesn't have. If the site's scripts run on Bun (like `scripts/init.ts`), also add `@types/bun`; otherwise add `@types/node`.
2. Copy `example.dev.vars`. If the site has secrets, list each one in it with a placeholder value (`RESEND_API_KEY=placeholder`). Find them in `env.schema` in the Astro config, or in the code that reads `env.`/`import.meta.env`. Don't read `.dev.vars` or `.env` files.
3. Add the scripts: `"types": "wrangler types --env-file example.dev.vars --include-runtime=false"`, `"check": "pnpm types && astro check"`, and `pnpm types && ` at the start of `dev`, so editors have the types too.
4. Add `worker-configuration.d.ts` to `.gitignore`, and delete it from git if it was committed (`git rm --cached worker-configuration.d.ts`).
5. Add `lib` (the utils submodule) to `exclude` in `tsconfig.json`: it's checked in its own repo, and its tests and optional modules need types the site doesn't have.
6. Run `pnpm check` and fix the errors it finds. Most will be real; fix them rather than loosening `tsconfig.json`. If there are many in code the person didn't ask to touch, list them and ask before fixing.

## Adapting it

- **The site isn't on Cloudflare Workers:** leave out `wrangler types`, the `types` script and `example.dev.vars`, and make `check` just `astro check`.
- **A custom Worker entry** (a Durable Object or `worker-entry.ts`): the Workers runtime types and the browser's DOM types declare some of the same globals. Check the Worker code as a separate TypeScript program with its own `tsconfig.worker.json` that includes only the Worker files, run by `tsc -p tsconfig.worker.json` in the `check` script. Ask before setting this up.
- **A hand-written `Env`** (an `interface Env` in `src/env.d.ts` or similar): it merges with the generated one, and clashes wherever the two type the same binding differently. Check that every binding it lists is in `wrangler.jsonc` and every secret in `example.dev.vars`, so the generated `Env` has them all, then delete it.
- **Fontsource packages before 5.3:** TypeScript 6 checks side-effect imports by default (`noUncheckedSideEffectImports`), and older Fontsource packages ship no types for them, so `import "@fontsource-variable/inter"` fails with "Cannot find module". Upgrade them to 5.3 or later.
- **The site already runs `wrangler types` with its real `.dev.vars`:** switch it to `example.dev.vars`, so CI and other machines get the same types.
- **The site already runs `wrangler types` with runtime types** and its DOM code type checks: check whether any browser code calls `append`, `prepend`, `before`, `after` or `replaceWith` on elements. If none does, the site may keep the runtime types; otherwise add `--include-runtime=false`.

## Check

`pnpm check` reports 0 errors, and `pnpm test` and `pnpm build` pass. `git status` doesn't show `worker-configuration.d.ts`.

## AGENTS.md

Add a section:

```markdown
## Verifying Work

Before finishing a change, run:

1. `pnpm check`: generates the Worker types (`pnpm types`) and type checks the project with `astro check`.
2. `pnpm test`: the unit tests.
3. `pnpm build`: then look at the built HTML in `dist/` for pages the change affects.

Secrets the Worker reads are listed, with placeholder values, in `example.dev.vars`; add new ones there, since `pnpm types` generates the `Env` type from it.
```
