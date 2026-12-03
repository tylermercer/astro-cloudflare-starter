---
id: 0002-gitignore-agent-folders
title: Ignore agent worktrees, browser tool output, local secrets and scratch notes
added: 2026-12-03
requires: []
assumes: []
opt-in: false
---

## What and why

Coding agents leave files in the repo that shouldn't be committed: Claude Code puts the worktrees it creates in `.claude/worktrees/`, and the Playwright MCP browser tool writes logs and page snapshots to `.playwright-mcp/`. This recipe ignores those, plus local secrets (`.env.local`, `.dev.vars`) and a `scratch/` folder for notes that aren't meant to be committed.

## Already has it?

`.gitignore` ignores `.claude/worktrees`, `.playwright-mcp`, `.env.local`, `.dev.vars` and `scratch`, with or without a trailing slash.

## Reference files

- `.gitignore`: the entries after "local secrets"

## Steps

1. Add whichever of these entries `.gitignore` lacks, with their comments:

   ```gitignore
   # local secrets
   .env.local
   .dev.vars

   # Claude-created worktrees
   .claude/worktrees/

   # Logs and page snapshots from the Playwright MCP browser tool
   .playwright-mcp/

   # Local scratch notes (not committed)
   scratch/
   ```

2. If any of these paths are already tracked, untrack them with `git rm -r --cached <path>` (this leaves the files on disk). Ask first if `scratch/` is tracked, since the site may use that name for something else.

## Adapting it

- If the site already uses a `scratch/` folder for committed files, leave that entry out and tell the person.
- Don't ignore all of `.claude/`: `.claude/settings.json` is meant to be committed (see `0003-claude-settings-deny-env`).

## Check

`git status --short` shows no files under the newly ignored paths, and `git check-ignore -v .claude/worktrees/x .playwright-mcp/x .dev.vars` names `.gitignore` for each.

## AGENTS.md

Nothing: `.gitignore` explains itself.
