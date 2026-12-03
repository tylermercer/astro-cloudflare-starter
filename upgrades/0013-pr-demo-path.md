---
id: 0013-pr-demo-path
title: Link the PR deploy comment to the page that shows the change
added: 2026-12-03
requires: [0011-pr-deploy-workflow]
assumes: [github-actions]
opt-in: false
---

## What and why

A preview URL lands on the home page, but most changes are somewhere else. With this recipe, whoever opens the PR (usually an agent) runs `pnpm set-pr-demo-path /the/page/`, which writes the path to `.env.pr-deploy.<branch-slug>`, and commits it. The PR deploy workflow reads that branch's file and adds a "Demo" row to its comment linking straight to the page.

The file is named after the branch, so two PRs merged one after the other don't conflict over it, and the workflow only reads the current branch's file, so a file left on `main` by an earlier PR is ignored. The script deletes other branches' files whenever it runs.

## Already has it?

The PR deploy comment links to a page other than the root, chosen per PR. Innerhelm's version (a `falti/dotenv-action` step that loads the first `.env.pr-deploy.*` file) counts as `applied-differently`; switching to this one avoids picking up another branch's file.

## Reference files

- `scripts/set-pr-demo-path.sh`
- `package.json`: the `set-pr-demo-path` script
- `.github/workflows/pr-deploy.yml`: the demo path lines in the "Extract variables" step, `url=${url%/}` in the deploy step, and the "Demo" row in the comment

## Steps

1. Copy the script and add the `package.json` script.
2. In the PR deploy workflow's step that slugifies the branch, read the branch's file and output `demo_path`, as the template does. The slug has to be worked out exactly as the script does it.
3. Make sure the preview URL output has no trailing slash, and add the "Demo" row to the comment.
4. If the site has Innerhelm's version, remove the `falti/dotenv-action` step and the old `env_file` logic.

## Adapting it

- **The site builds the preview URL itself** rather than reading it from wrangler: append the path to that URL.
- **The site's `.gitignore` ignores `.env*`**: add `!.env.pr-deploy.*`, since these files must be committed. They hold no secrets.

## Check

On a branch, `pnpm set-pr-demo-path about` fails with a usage message, and `pnpm set-pr-demo-path /about/` writes `.env.pr-deploy.<branch-slug>`. Running the workflow's slug and `sed` lines in a shell on that branch prints `/about/`. Delete the file afterwards unless the PR wants it. On the next pull request, the comment's "Demo" row links to the page.

## AGENTS.md

Add a section:

```markdown
## PR Deploy Demo Path

Before opening a pull request, run `pnpm set-pr-demo-path <path>` and commit the file it writes, so the PR's deploy comment links to the page that best shows the change. `<path>` must be a real page on the site that starts with `/`, such as `/` or `/posts/my-post/`. The file is named after the branch, so parallel PRs don't conflict over it.
```
