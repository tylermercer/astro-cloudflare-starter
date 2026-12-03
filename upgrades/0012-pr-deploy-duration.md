---
id: 0012-pr-deploy-duration
title: Show how long the PR deploy took in its comment
added: 2026-12-03
requires: [0011-pr-deploy-workflow]
assumes: [github-actions]
opt-in: false
---

## What and why

The PR deploy comment gets a "Pipeline duration" row (such as `2m 14s`), so a PR that makes the build much slower is noticed when it's reviewed rather than later.

## Already has it?

The PR deploy workflow records a start time and the comment shows a duration.

## Reference files

- `.github/workflows/pr-deploy.yml`: the "Record workflow start time" step (first), the "Calculate pipeline duration" step (before the comment), and the comment's last row

## Steps

1. Add the "Record workflow start time" step as the first step of the PR deploy job.
2. Add the "Calculate pipeline duration" step just before the step that comments on the PR.
3. Add the "Pipeline duration" row to the comment table.

## Adapting it

- **The PR deploy workflow has several deploy jobs**: add the steps to the job that writes the comment; its duration then covers that job only. Say so in the summary.
- **The comment isn't a table**: add the duration in whatever form the comment uses.

## Check

`python3 -c "import yaml; yaml.safe_load(open('.github/workflows/pr-deploy.yml'))"` parses. On the next pull request, the comment has a "Pipeline duration" row with a value such as `1m 52s`.

## AGENTS.md

Nothing.
