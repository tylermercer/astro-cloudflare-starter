---
id: 0015-upgrade-to-astro-7-4
title: Upgrade to Astro 7.4, Cloudflare adapter 14.4 and wrangler 4.170
added: 2026-12-03
requires: []
assumes: [astro, cloudflare-workers]
opt-in: false
---

## What and why

Brings the core packages up to versions that work together, and that `0016-satteri-markdown` needs:

| Package                              | From  | To         |
| ------------------------------------ | ----- | ---------- |
| `astro`                              | 7.2   | `^7.4.14`  |
| `@astrojs/cloudflare`                | 14.2  | `^14.4.10` |
| `wrangler`                           | 4.125 | `^4.170.0` |
| `@astrojs/markdown-remark` (if used) | 7.2   | `^7.3.10`  |
| Node.js (`.nvmrc`)                   | 22.12 | 24         |

They have to move together: adapter 14.2 imports an export Astro 7.4 removed (`beginContentEntryCollection`), adapter 14.4's Vite plugin refuses wrangler older than 4.168, and Markdown packages built for a different Astro minor version fail `astro check` with a long "`MarkdownProcessor<...>` is not assignable" error, because two copies of `@astrojs/internal-helpers` end up installed. Astro 7.4 also needs Node.js 22.23.4 or later, and refuses to run on older versions; CI reads the version from `.nvmrc`.

## Already has it?

`package.json` has `astro` at 7.4 or later and `@astrojs/cloudflare` at 14.4 or later, and `.nvmrc` names Node.js 22.23.4 or later (check the installed versions with `pnpm list astro @astrojs/cloudflare wrangler`).

## Reference files

- `package.json`: the versions
- `.nvmrc`: the Node.js version CI uses
- `pnpm-workspace.yaml`: the `minimumReleaseAgeExclude` entries for the old versions removed

## Steps

1. Set `.nvmrc` (or wherever the site's CI gets its Node.js version, such as `node-version` in its workflows) to `24`, the current LTS release. Any version from 22.23.4 up works.
2. `pnpm add astro@^7.4 @astrojs/cloudflare@^14.4` and `pnpm add -D wrangler@^4.168`.
3. If the site uses `@astrojs/markdown-remark`, `@astrojs/markdown-satteri`, `@astrojs/mdx` or other `@astrojs/*` integrations, upgrade them to their latest versions too (`pnpm add <package>@latest`), so they're built for the same Astro.
4. Remove `minimumReleaseAgeExclude` entries in `pnpm-workspace.yaml` that name the old versions.
5. If `compatibility_date` in the wrangler config is earlier than the template's, because `0005-wrangler-config-refresh` stopped at the newest date the old wrangler supported, set it to the template's now (or the newest date the new wrangler supports, found the same way).
6. Run the check, and fix what it finds. Read the [Astro changelog](https://github.com/withastro/astro/blob/main/packages/astro/CHANGELOG.md) between the site's old version and the new one for changes that affect the site.

## Adapting it

- **The site is on Astro 6 or earlier:** this isn't a minor upgrade. Stop and tell the person; upgrading major versions is its own job (see Astro's upgrade guides).
- **`pnpm add` refuses a version because of `minimumReleaseAge`:** the version is newer than the site's pnpm allows. Use the newest version that's allowed, as long as it's at least the ones above, or ask the person whether to exclude it.
- **The site pins exact versions** (no `^`): keep pinning, at the versions above or later.
- **`@astrojs/check` and `typescript` are in `dependencies`:** move them to `devDependencies`, as the template has them; only `pnpm check` uses them. Leave them if the site's deploy installs only production dependencies and type checks there.
- **pnpm 11 stops the install with `ERR_PNPM_IGNORED_BUILDS`:** it runs a package's build script only once `allowBuilds` in `pnpm-workspace.yaml` decides it. Add the template's entries for the packages the site has (`@parcel/watcher`, which `sass` uses, and `esbuild`, `sharp` and `workerd`), and any others it names.

## Check

`pnpm check` reports no errors, and `pnpm test` and `pnpm build` pass. `npx wrangler dev` serves `/` with a 200 and the site's pages look right.

## AGENTS.md

Nothing.
