---
id: 0009-feature-flags
title: Add feature flags with off, staging and production levels
added: 2026-12-03
requires: [0008-environment-helpers]
assumes: [astro]
opt-in: false
---

## What and why

Feature flags let unfinished work be merged to `main` and deployed without being visible in production. Each flag has a level:

- `off`: disabled everywhere.
- `staging`: enabled on the dev server, in agent builds and on PR deploys; disabled in production.
- `production`: enabled everywhere, until the flag is removed.

Levels live in `src/featureFlagLevels.ts`, which imports nothing from Astro, so scripts outside Astro can read them. Code checks a flag with `isFeatureEnabled('flag-name')` from `src/featureFlags.ts`, which uses the `appMode` from `0008-environment-helpers`. Flag names are type checked: a typo is a type error.

## Already has it?

The site has a list of flags with levels and a function that checks them against the environment. A flag system with only on and off (no level that's on outside production) counts as `applied-differently`.

## Reference files

- `src/featureFlagLevels.ts`: the levels type and the `FLAGS` list (empty in the template)
- `src/featureFlags.ts`: `isFeatureEnabled`
- `src/utils/isLevelEnabled.ts` and its test: the decision, as a pure function

## Steps

1. Copy the three files and the test, adjusting import paths to where the site keeps `getAppMode` and `env`.
2. If the site already gates features some other way (env var checks, commented-out code), list them for the person and offer to move them to flags.

## Adapting it

- **The site has more app modes** than local, claude, pr and production (see `0008-environment-helpers`): decide with the person which of them `staging` features show in, and update `isLevelEnabled` and its test.
- **MDX content needs gating:** a small component that renders its slot only when `isFeatureEnabled(flag)` is true works well. Add it only if the site gates content.

## Check

`pnpm check` and `pnpm test` pass. To try a flag: add `'test-flag': 'staging'` to `FLAGS`, render `{isFeatureEnabled('test-flag') && <p>flagged</p>}` on a page, and check that the text is in `dist/` after `IS_PR_DEPLOY=true pnpm build` but not after `pnpm build`. Then remove the test flag.

## AGENTS.md

Add a section:

```markdown
## Feature Flags

Gate unfinished features with flags. Set each flag's level in `src/featureFlagLevels.ts` (`off`, `staging`: on everywhere except production, or `production`), and check it with `isFeatureEnabled('flag-name')` from `src/featureFlags.ts`. For a page that shouldn't exist in production yet, call `isFeatureEnabled` in the route's `getStaticPaths()` and return `[]` when it's off. When a flag has been at `production` for a while, remove it and its checks.
```
