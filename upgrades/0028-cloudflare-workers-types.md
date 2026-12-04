---
id: 0028-cloudflare-workers-types
title: Declare the cloudflare:workers module so server code can import env
added: 2026-12-03
requires: [0007-type-checking]
assumes: [astro, cloudflare-workers]
opt-in: false
---

## What and why

Server code (API routes, server-rendered pages) reads bindings and secrets with `import { env } from "cloudflare:workers"`. `0007-type-checking` generates the `Env` type but leaves out the Workers runtime types (`--include-runtime=false`), which is where `cloudflare:workers` is declared, and the Cloudflare adapter doesn't declare it either: its types only add the runtime to `App.Locals`. So that import fails `astro check` with "Cannot find module 'cloudflare:workers'". `src/cloudflare-workers.d.ts` declares the module, with `env` typed as the generated `Env`.

## Already has it?

A `.d.ts` file in the site declares `module "cloudflare:workers"` (search for `cloudflare:workers` in `*.d.ts` files), or the site type checks with the Workers runtime types, which declare it.

## Reference files

- `src/cloudflare-workers.d.ts`

## Steps

1. Copy `src/cloudflare-workers.d.ts`. It has to stay a script, with no top-level `import` or `export`, or the declaration stops being global.
2. If the site has a hand-written declaration of the module (often in `src/env.d.ts`), delete it in favor of this one.

## Adapting it

- **The site needs more than `env`** from the module (`DurableObject`, `WorkflowEntrypoint`): those are runtime types. Check that code as a separate program with the runtime types, as `0007-type-checking` describes for a custom Worker entry.
- **Bindings typed with runtime types:** the generated `Env` names types such as `Fetcher` and `KVNamespace`, which don't exist without the runtime types, so those bindings aren't fully typed. Declare the few the site uses, or install `@cloudflare/workers-types` and import them where needed.

## Check

`pnpm check` reports no errors. A server file with `import { env } from "cloudflare:workers"` type checks, and `env.SOME_BINDING_THAT_DOES_NOT_EXIST` is an error.

## AGENTS.md

Nothing: the file's comment explains it.
