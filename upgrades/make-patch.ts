/**
 * Makes a recipe's patch, or checks the patches a pull request adds. Template only. Run from the
 * template's root:
 *
 *   node upgrades/make-patch.ts <recipe-id>[.r<N>] [--from <rev>] [--to <rev>]
 *   node upgrades/make-patch.ts --check [--base <rev>]
 *
 * The first writes `upgrades/<recipe-id>.patch`, or `upgrades/<recipe-id>.r<N>.patch` for revision N
 * of a recipe (see "Revising a recipe" in upgrades/README.md): the diff from `--from` (default: where the branch
 * left `origin/main`) to `--to` (default: `HEAD`), leaving out `PATCH_EXCLUDES`. It diffs the files
 * `init.ts` strips template-only blocks from (`TEMPLATE_MARKED_FILES`) as `init.ts` leaves them, so
 * the patch neither brings the blocks back nor expects a site to have them. It diffs commits, not the
 * working tree, so commit the feature first.
 *
 * `--check` checks the patches added since the branch left `--base` (default `origin/main`): that
 * they match the branch's head, cover every file it changes, and that it changes no patch already on
 * `--base`. See upgrades/README.md, "Writing a recipe".
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  checkAddedPatches,
  diffPathspecs,
  isExcluded,
  parsePatch,
  parsePatchId,
  siteVersion,
  type AddedPatch,
} from "./patches.ts";
import { recipeRevision } from "../scripts/initSteps.ts";
import { TEMPLATE_MARKED_FILES } from "../scripts/initSteps.ts";

const git = (args: string[], options: { input?: string; env?: NodeJS.ProcessEnv } = {}) =>
  execFileSync("git", args, { encoding: "utf-8", maxBuffer: 1 << 28, ...options });
const lines = (text: string) => text.split("\n").filter(Boolean);

/**
 * A tree of `rev` as `init.ts` would leave a site: the marked files without their template-only
 * blocks. Writes the stripped files to the repository's objects (not to any branch). The other
 * paths `init.ts` deletes are left out of the diff by its pathspecs instead.
 */
function siteTree(rev: string): string {
  const dir = mkdtempSync(join(tmpdir(), "site-tree-"));
  const env = { ...process.env, GIT_INDEX_FILE: join(dir, "index") };
  try {
    git(["read-tree", rev], { env });
    for (const path of TEMPLATE_MARKED_FILES) {
      const entry = git(["ls-tree", rev, "--", path]).trim();
      if (!entry) continue;
      const [mode] = entry.split(" ");
      const text = git(["show", `${rev}:${path}`]);
      const stripped = siteVersion(path, text);
      if (stripped === text) continue;
      const blob = git(["hash-object", "-w", "--stdin"], { input: stripped }).trim();
      git(["update-index", "--cacheinfo", `${mode},${blob},${path}`], { env });
    }
    return git(["write-tree"], { env }).trim();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The diff from `from` to `to` that a site would want: see the comment at the top. */
function siteDiff(from: string, to: string): string {
  return git([
    "diff",
    "--full-index",
    "--binary",
    siteTree(from),
    siteTree(to),
    "--",
    ...diffPathspecs(),
  ]);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    from: { type: "string" },
    to: { type: "string", default: "HEAD" },
    check: { type: "boolean", default: false },
    base: { type: "string", default: "origin/main" },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function makePatch(id: string) {
  const parsed = parsePatchId(id);
  if (!parsed)
    fail(
      `Expected a recipe id such as 0027-some-feature, or a revision such as 0027-some-feature.r2, not "${id}".`,
    );
  const recipePath = `upgrades/${parsed.recipe}.md`;
  if (!existsSync(recipePath)) fail(`There's no ${recipePath}. Write the recipe first.`);
  const revision = recipeRevision(readFileSync(recipePath, "utf-8"));
  if (parsed.revision > 1 && parsed.revision !== revision) {
    fail(
      `${recipePath} is at revision ${revision}. Set its revision to ${parsed.revision} and describe it under Revisions first.`,
    );
  }

  const to = values.to;
  const from = values.from ?? git(["merge-base", "origin/main", to]).trim();
  const patch = siteDiff(from, to);
  if (!patch)
    fail(
      `Nothing changed between ${from} and ${to} outside the paths and blocks patches leave out.`,
    );

  const uncommitted = lines(git(["status", "--porcelain", "--", ...diffPathspecs()]));
  if (uncommitted.length > 0) {
    console.warn(
      `These uncommitted changes aren't in the patch, which is made from commits:\n${uncommitted.join("\n")}`,
    );
  }

  writeFileSync(`upgrades/${id}.patch`, patch);
  console.log(`Wrote upgrades/${id}.patch (${from.slice(0, 7)}..${to}), changing:`);
  for (const file of parsePatch(patch)) {
    console.log(
      `  ${file.status.padEnd(8)} ${file.oldPath === file.newPath ? file.newPath : `${file.oldPath} -> ${file.newPath}`}`,
    );
  }
  const marked = lines(
    git(["diff", "--name-only", from, to, "--", ...TEMPLATE_MARKED_FILES]),
  ).filter((path) => !isExcluded(path));
  if (marked.length > 0) {
    console.log(
      `Diffed without their template-only blocks, as init.ts leaves them: ${marked.join(", ")}`,
    );
  }
}

function check() {
  const mergeBase = git(["merge-base", values.base, "HEAD"]).trim();
  const patchFiles = (filter: string) =>
    lines(
      git([
        "diff",
        "--name-only",
        "--no-renames",
        `--diff-filter=${filter}`,
        mergeBase,
        "HEAD",
        "--",
        "upgrades/*.patch",
      ]),
    );

  const problems: string[] = [];
  for (const path of patchFiles("DM")) {
    problems.push(
      `${path} is already on ${values.base}, and patches are append-only: revise the recipe with a new revision patch instead.`,
    );
  }

  const added: AddedPatch[] = patchFiles("A").map((path) => ({
    id: path.replace(/^upgrades\//, "").replace(/\.patch$/, ""),
    files: parsePatch(readFileSync(path, "utf-8")),
  }));
  if (added.length > 0) {
    // Compared as a site would have them: a file the PR changes only inside template-only blocks
    // needs no patch, and a patch isn't stale for a change inside one.
    const changed = parsePatch(siteDiff(mergeBase, "HEAD")).flatMap((file) => [
      file.oldPath,
      file.newPath,
    ]);
    const head = siteTree("HEAD");
    const headBlob = (path: string) => {
      try {
        return execFileSync("git", ["rev-parse", "--verify", "--quiet", `${head}:${path}`], {
          encoding: "utf-8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
      } catch {
        return undefined;
      }
    };
    problems.push(...checkAddedPatches(added, changed, headBlob));
  }

  if (problems.length > 0) {
    fail(
      `${problems.join("\n")}\n\nRemake a recipe's patch with: node upgrades/make-patch.ts <recipe-id>, or <recipe-id>.r<N> for a revision` +
        " (with --from and --to if the PR has more than one).",
    );
  }
  console.log(
    added.length > 0
      ? `Checked ${added.map(({ id }) => `${id}.patch`).join(", ")}.`
      : "No patches added.",
  );
}

if (values.check) {
  check();
} else if (positionals.length === 1 && positionals[0]) {
  makePatch(positionals[0]);
} else {
  fail(
    "Usage: node upgrades/make-patch.ts <recipe-id>[.r<N>] [--from <rev>] [--to <rev>] | --check [--base <rev>]",
  );
}
