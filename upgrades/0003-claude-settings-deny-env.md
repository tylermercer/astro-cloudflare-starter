---
id: 0003-claude-settings-deny-env
title: Stop Claude Code from reading env files and secrets
added: 2026-12-03
requires: [0002-gitignore-agent-folders]
assumes: [claude-code]
opt-in: false
---

## What and why

`.env` files and `.dev.vars` hold API tokens and other secrets. An agent that reads them puts the secrets in its context, where they can end up in logs, commits or other tools. A committed `.claude/settings.json` denies Claude Code's `Read` tool on those files for everyone who works on the repo.

The site's code and builds still read them as usual; this only affects what the agent can open.

## Already has it?

`.claude/settings.json` has a `permissions.deny` list with `Read(**/.env)` and `Read(**/.dev.vars)` entries, or equivalent patterns.

## Reference files

- `.claude/settings.json`: the deny list

## Steps

1. If `.claude/settings.json` doesn't exist, copy the template's.
2. If it does, merge the template's `permissions.deny` entries into its own `permissions.deny` list, keeping the site's other settings.
3. Make sure `.claude/settings.json` isn't gitignored, and is committed. (`.claude/settings.local.json` is the per-person file; leave it alone.)

## Adapting it

- If the site keeps secrets in other files (such as `.env.preview` or `secrets.json`), add `Read(**/<name>)` entries for them too.
- Agents that aren't Claude Code don't read this file. If the site's AGENTS.md is used with other agents, the AGENTS.md section below covers them.

## Check

`.claude/settings.json` parses as JSON (`node -e "JSON.parse(require('fs').readFileSync('.claude/settings.json','utf8'))"`), and `git ls-files .claude/settings.json` lists it once committed.

## AGENTS.md

Add to a "Known Gotchas" or conventions section:

```markdown
- **Don't read env files**: `.env*` and `.dev.vars` hold secrets, and `.claude/settings.json` denies reading them. To find out which variables exist, read the code that uses them, not the files.
```
