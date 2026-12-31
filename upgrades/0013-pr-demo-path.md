---
id: 0013-pr-demo-path
title: Link the PR deploy comment to the page that shows the change
added: 2026-12-03
requires: [0011-pr-deploy-workflow]
assumes: [github-actions, pnpm]
opt-in: false
revision: 4
---

## What and why

A preview URL lands on the home page, but most changes are somewhere else. With this recipe, whoever opens the PR (usually an agent) runs `pnpm set-pr-demo-path /the/page/`, which writes the path to `.env.pr-deploy.<branch-slug>`, and commits it. The PR deploy workflow reads that branch's file, and the comment's one "Preview" link goes straight to the page (or to the home page when no path is set). The preview's root is one click away from any page, so a separate link to it isn't needed.

The file can also set environment variables for that PR's preview: `pnpm set-pr-demo-path /the/page/ IS_PR_DEPLOY=false` builds it as production would be. The workflow loads them before the build and the deploy, over the values it sets itself.

The file is named after the branch, and every line starts with the branch's slug (`: my-branch; PR_DEPLOY_DEMO_PATH='/'`, where `:` is a command that does nothing), so parallel PRs don't conflict over it. Both are needed: each PR deletes the file the last merged PR left on `main` and adds its own, and if the contents matched, git would read that as two renames of one file, which conflict. The workflow only reads the current branch's file, so a file left on `main` by an earlier PR is ignored. The script deletes other branches' files whenever it runs.

## Already has it?

The PR deploy comment links to a page other than the root, chosen per PR. Innerhelm's version (a `falti/dotenv-action` step that loads the first `.env.pr-deploy.*` file) counts as `applied-differently`; switching to this one avoids picking up another branch's demo path.

## Reference files

- `scripts/set-pr-demo-path.sh`
- `package.json`: the `set-pr-demo-path` script
- `.github/workflows/pr-deploy.yml`: the `env_file` and `demo_path` lines in the "Extract variables" step, `PR_ENV_FILE` and the lines that `source` it in the build and deploy steps, `url=${url%/}` in the deploy step, and the "Preview" row in the comment

## Steps

1. Copy the script and add the `package.json` script.
2. In the PR deploy workflow's step that slugifies the branch, read the branch's file and output `demo_path` and, when the file exists, `env_file`, as the template does. The slug has to be worked out exactly as the script does it. The template reads the file with bash's `source`, which handles its quotes and skips the slugs; anything else that reads it has to strip the `: <slug>; ` from the start of each line.
3. In the build step and the deploy step, pass that output as `PR_ENV_FILE` in the step's `env`, and `source` the file between `set -a` and `set +a` before the step's other commands. The step's own `env` can't do this, since the names aren't known in advance.
4. Make sure the preview URL output has no trailing slash, and make the comment's preview link the URL followed by `demo_path`, in one "Preview" row (when `demo_path` is empty, that's the home page). Don't keep a separate row for the root.
5. If the site has Innerhelm's version, remove the `falti/dotenv-action` step and the old `env_file` logic.

## Adapting it

- **The site builds the preview URL itself** rather than reading it from wrangler: append the path to that URL.
- **The site deploys with plain `wrangler`** (it doesn't have `0030-varlock`): `wrangler preview` doesn't upload the step's environment, so the variables reach only the build. Load the file in the deploy step anyway: it does no harm, and `0030-varlock` needs it there. For a variable that the Worker reads at runtime, pass it in the deploy command, after sourcing the file: `${NAME:+--var "NAME:$NAME"}`, which leaves the flag out on branches that don't set it. The revision 3 patch conflicts on the deploy command: keep the site's `wrangler preview` line, and add the patch's `PR_ENV_FILE` block above it (`varlock-wrangler` comes with `0030-varlock`). In the AGENTS.md section, say the variables apply to the build only, and replace the sentence about `.env.schema` with wherever the site declares its variables, or leave it out.
- **The site has no feature flags** (`0009-feature-flags`): leave "with `staging` features off" out of the AGENTS.md section, and the same words out of the script's comment.
- **The site uses npm:** arguments go after `--`, as in `npm run set-pr-demo-path -- / NAME=value`.
- **The site's workflow doesn't set `IS_PR_DEPLOY`:** use one of the site's own variables as the example in the script's comment and AGENTS.md.
- **The site's `.gitignore` ignores `.env*`**: add `!.env.pr-deploy.*`, since these files must be committed. They hold no secrets.

## Check

On a branch, `pnpm set-pr-demo-path about` fails with a usage message, and `pnpm set-pr-demo-path /about/` writes `.env.pr-deploy.<branch-slug>`, with one line: `: <branch-slug>; PR_DEPLOY_DEMO_PATH='/about/'`. `pnpm set-pr-demo-path /about/ FOO` fails and leaves the file as it was, and `pnpm set-pr-demo-path /about/ IS_PR_DEPLOY=false` adds a second line, `: <branch-slug>; IS_PR_DEPLOY='false'`. With that file, the workflow's "Extract variables" lines, run in bash on that branch (with `BRANCH` set to its name and `GITHUB_OUTPUT` to a temporary file), output `demo_path=/about/`, without the quotes or the slug, and `env_file` with the file's name; and `(set -a; source ./.env.pr-deploy.<branch-slug>; env | grep IS_PR_DEPLOY)` prints `IS_PR_DEPLOY=false`. Both `grep -c 'outputs.env_file' .github/workflows/pr-deploy.yml` and `grep -cF 'source "./$PR_ENV_FILE"' .github/workflows/pr-deploy.yml` print 2, for the build and deploy steps (without `PR_ENV_FILE` in a step's `env`, its variables are skipped with no message). Delete the file afterwards unless the PR wants it. On the next pull request, the comment's "Preview" row links to the page, and with no file for the branch, to the home page.

## AGENTS.md

Add a section:

```markdown
## PR Deploy Demo Path

Before opening a pull request, run `pnpm set-pr-demo-path <path>` and commit the file it writes, so the PR's deploy comment links to the page that best shows the change. `<path>` must be a real page on the site that starts with `/`, such as `/` or `/posts/my-post/`. The file is named after the branch, and each line starts with the branch's slug, so parallel PRs don't conflict over it: write it with the script, not by hand. (If a rebase ever stops on these files, run the script again with the same arguments, then `git add -A -- '.env.pr-deploy.*'` and `git rebase --continue`.) The script deletes the other branches' files, so a PR stacked on another one deletes that one's file; that's harmless as long as the lower PR merges first.

To set environment variables for the PR's preview too, add them after the path: `pnpm set-pr-demo-path / IS_PR_DEPLOY=false` builds the preview as production would be, with `staging` features off. They apply to that branch's build and deployed Worker, over the values CI sets, and not to its type check or tests, or to other branches once the file is merged. A variable has to be declared in `.env.schema` for the site to read it. The file is committed, so never put a secret in it.
```

## Revisions

### Revision 2 (2026-12-14)

The comment had a "Preview URL" row for the root and a "Demo" row for the page. Now one "Preview" row links to the demo page, or to the root when the branch has no path set: the root is a click away from any page, and two links made people wonder which to open. A site whose comment links more than one deploy (such as Innerhelm's, which also links preprod) can keep separate rows: leave them, and record revision 2 in `astroflare.json`.

To catch up, apply `0013-pr-demo-path.r2`, or by hand: in the PR deploy workflow's comment, replace the "Preview URL" and "Demo" rows with one row whose value is the preview URL followed directly by the `demo_path` output, `${{ steps.deploy.outputs.url }}${{ steps.extract_vars.outputs.demo_path }}` in the template (use the site's own step ids). Optionally, add the sentence about stacked PRs ("The script deletes the other branches' files...") to the end of the site's "PR Deploy Demo Path" section, if it doesn't have it.

### Revision 3 (2026-12-28)

Two changes:

- **Parallel PRs with the same demo path no longer conflict.** Each PR deletes the file the last merged PR left on `main` and adds its own. When all three held the same line, git read both PRs as renaming that file, to different names, and the second one couldn't be rebased. Now the script ends every line with the branch's name in a comment, so the files don't match. A file on `main` in the old format doesn't need changing. One case is left: git compares long lines in pieces of 64 characters, so PRs whose demo path is the same, and about 30 characters or longer, can still conflict if the file on `main` has that path too. (The limit is about 39, less any prefix the branch names share, such as `claude/`.) To resolve it, run the script again during the rebase, which now works there, then `git add -A -- '.env.pr-deploy.*'` and `git rebase --continue`.
- **The file can set environment variables for the PR's preview**, given as `NAME=value` after the path (`pnpm set-pr-demo-path / IS_PR_DEPLOY=false`). This comes from Innerhelm.

To catch up, apply `0013-pr-demo-path.r3`, or by hand: replace `scripts/set-pr-demo-path.sh` with the template's, and follow Steps 2 and 3 for the PR deploy workflow. The workflow has to change along with the script: the old `sed` line would read the comment as part of the path. A site that deploys with plain `wrangler` should see Adapting it. The new workflow also reads files in the old format, so most open PRs need nothing. Run the script again on one whose path has characters that bash treats specially (`&`, `$`, spaces, parentheses), which the old format didn't quote, or whose path is the same as another open PR's.

A site with the recipe `applied-differently` needs the comment at the end of every line its script writes (variables too: PRs that set the same ones would match again), and whatever reads the file has to strip it: `source` does, but check any other parser (such as `falti/dotenv-action`), or read the path with `source` as the template does. Innerhelm's form already sets variables, for its build only; that can stay as it is.

In the site's AGENTS.md, replace the "PR Deploy Demo Path" section with the one above, adapted as Adapting it says.

### Revision 4 (2026-12-30)

**Parallel PRs with the same long demo path no longer conflict.** Revision 3 put the branch's name at the end of each line, but git compares long lines in pieces of 64 characters, so when the path was about 30 characters or longer, the first piece matched in every PR's file. Now each line starts with the branch's slug instead: `: my-branch; PR_DEPLOY_DEMO_PATH='/'`. The `:` is a shell command that does nothing, so `source` reads the file as before. It's the slug rather than the branch's name because a name can have characters that bash treats specially. Only a much longer path (over about 110 characters) can still conflict.

To catch up, apply `0013-pr-demo-path.r4`, or by hand: replace `scripts/set-pr-demo-path.sh` with the template's. A site that has changed the script needs only its new `echo` line, which writes each line of the file, and the comment above it. The workflow doesn't have to change as long as it reads the file with `source`, which handles both formats; anything else that reads the file has to strip the slug from the start of each line instead of the comment from the end. A file on `main` in the old format doesn't need changing, and neither do open PRs, unless one conflicts: run the script again on that one.

In the site's AGENTS.md, update the "PR Deploy Demo Path" section: each line now starts with the branch's slug, and the sentence in parentheses about conflicts is shorter.
