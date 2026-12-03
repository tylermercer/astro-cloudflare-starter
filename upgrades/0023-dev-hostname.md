---
id: 0023-dev-hostname
title: Print the dev server's address under the site's own name
added: 2026-12-03
requires: []
assumes: [astro]
opt-in: false
---

## What and why

Every Astro project's dev server starts at `localhost:4321`, and browsers share cookies across ports and storage across projects that reuse a port, so one project's login, theme choice or service worker can turn up in another. Browsers send any `*.localhost` name to the machine and treat each name as a separate site, so opening `http://<site>.localhost:4321/` keeps each project's state apart.

A small integration, `devHostname`, prints that address when the dev server starts. The server stays bound as usual, so `localhost` still works.

**Sites that set `vite.server.hostname`** (as the personal website and Scriptures of the Chosen did): that isn't a Vite option and does nothing; remove it. Don't use Astro's `server.host: '<site>.localhost'` either: it binds the server to that name, which fails to start on systems whose resolver doesn't know `*.localhost` (such as macOS without a hosts entry).

## Already has it?

`astro.config` has the `devHostname` integration, or the person already opens the site at its own `*.localhost` name some other way.

## Reference files

- `src/integrations/devHostname.ts` and its test
- `astro.config.mjs`: `devHostname('astroflare')` in `integrations`
- `README.md`: "A dev address of its own"

## Steps

1. Copy `src/integrations/devHostname.ts` and its test.
2. Add `devHostname('<name>')` to `integrations` in the Astro config, with a short name for the site (its project name, or something shorter, such as `sotc`), and remove `vite.server.hostname` if it's there.
3. Add the README note, with the site's name.

## Adapting it

- **The site's code checks for `localhost`** (for example `location.hostname === 'localhost'` to detect development): also accept names ending in `.localhost`, or use the environment helpers from `0008-environment-helpers` instead.
- **OAuth or other callbacks registered for `localhost`:** register `<name>.localhost` too, or keep using `localhost` for that flow.

## Check

`pnpm test` passes. `pnpm dev` (or `astro dev logs`, if Astro runs the server in the background) prints `Open http://<name>.localhost:<port>/ ...`, and that address serves the site in a browser.

## AGENTS.md

Nothing.
