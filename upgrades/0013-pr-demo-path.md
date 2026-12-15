---
id: 0013-pr-demo-path
title: Link the PR deploy comment to the page that shows the change
added: 2026-12-03
requires: [0011-pr-deploy-workflow]
assumes: [github-actions]
opt-in: false
revision: 2
---

## What and why

A preview URL lands on the home page, but most changes are somewhere else. With this recipe, whoever opens the PR (usually an agent) runs `pnpm set-pr-demo-path /the/page/`, which writes the path to `.env.pr-deploy.<branch-slug>`, and commits it. The PR deploy workflow reads that branch's file, and the comment's one "Preview" link goes straight to the page (or to the home page when no path is set). The preview's root is one click away from any page, so a separate link to it isn't needed.

The file is named after the branch, so two PRs merged one after the other don't conflict over it, and the workflow only reads the current branch's file, so a file left on `main` by an earlier PR is ignored. The script deletes other branches' files whenever it runs.

## Already has it?

The PR deploy comment links to a page other than the root, chosen per PR. Innerhelm's version (a `falti/dotenv-action` step that loads the first `.env.pr-deploy.*` file) counts as `applied-differently`; switching to this one avoids picking up another branch's file.

## Reference files

- `scripts/set-pr-demo-path.sh`
- `package.json`: the `set-pr-demo-path` script
- `.github/workflows/pr-deploy.yml`: the demo path lines in the "Extract variables" step, `url=${url%/}` in the deploy step, and the "Preview" row in the comment

## Steps

1. Copy the script and add the `package.json` script.
2. In the PR deploy workflow's step that slugifies the branch, read the branch's file and output `demo_path`, as the template does. The slug has to be worked out exactly as the script does it.
3. Make sure the preview URL output has no trailing slash, and make the comment's preview link the URL followed by `demo_path`, in one "Preview" row (when `demo_path` is empty, that's the home page). Don't keep a separate row for the root.
4. If the site has Innerhelm's version, remove the `falti/dotenv-action` step and the old `env_file` logic.

## Adapting it

- **The site builds the preview URL itself** rather than reading it from wrangler: append the path to that URL.
- **The site's `.gitignore` ignores `.env*`**: add `!.env.pr-deploy.*`, since these files must be committed. They hold no secrets.

## Check

On a branch, `pnpm set-pr-demo-path about` fails with a usage message, and `pnpm set-pr-demo-path /about/` writes `.env.pr-deploy.<branch-slug>`. Running the workflow's slug and `sed` lines in a shell on that branch prints `/about/`. Delete the file afterwards unless the PR wants it. On the next pull request, the comment's "Preview" row links to the page, and with no file for the branch, to the home page.

## AGENTS.md

Add a section:

```markdown
## PR Deploy Demo Path

Before opening a pull request, run `pnpm set-pr-demo-path <path>` and commit the file it writes, so the PR's deploy comment links to the page that best shows the change. `<path>` must be a real page on the site that starts with `/`, such as `/` or `/posts/my-post/`. The file is named after the branch, so parallel PRs don't conflict over it. The script deletes the other branches' files, so a PR stacked on another one deletes that one's file; that's harmless as long as the lower PR merges first.
```

## Revisions

### Revision 2 (2026-12-14)

The comment had a "Preview URL" row for the root and a "Demo" row for the page. Now one "Preview" row links to the demo page, or to the root when the branch has no path set: the root is a click away from any page, and two links made people wonder which to open. A site whose comment links more than one deploy (such as Innerhelm's, which also links preprod) can keep separate rows: leave them, and record revision 2 in `astroflare.json`.

To catch up, apply `0013-pr-demo-path.r2`, or by hand: in the PR deploy workflow's comment, replace the "Preview URL" and "Demo" rows with one row whose value is the preview URL followed directly by the `demo_path` output, `${{ steps.deploy.outputs.url }}${{ steps.extract_vars.outputs.demo_path }}` in the template (use the site's own step ids). Optionally, add the sentence about stacked PRs ("The script deletes the other branches' files...") to the end of the site's "PR Deploy Demo Path" section, if it doesn't have it.
