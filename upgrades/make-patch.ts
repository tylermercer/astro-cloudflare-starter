/**
 * Makes a recipe's patch, or checks the patches a pull request adds. Template only. Run from the
 * template's root:
 *
 *   node upgrades/make-patch.ts <recipe-id> [--from <rev>] [--to <rev>]
 *   node upgrades/make-patch.ts --check [--base <rev>]
 *
 * The first writes `upgrades/<recipe-id>.patch`: the diff from `--from` (default: where the branch
 * left `origin/main`) to `--to` (default: `HEAD`), leaving out `PATCH_EXCLUDES`. It diffs commits,
 * not the working tree, so commit the feature first.
 *
 * `--check` checks the patches added since the branch left `--base` (default `origin/main`): that
 * they match the branch's head, cover every file it changes, and that it changes no patch already on
 * `--base`. See upgrades/README.md, "Writing a recipe".
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkAddedPatches, diffPathspecs, parsePatch, type AddedPatch } from "./patches.ts";

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf-8", maxBuffer: 1 << 28 });
const lines = (text: string) => text.split("\n").filter(Boolean);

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
  if (!/^\d{4}-[a-z0-9-]+$/.test(id)) fail(`Expected a recipe id such as 0027-some-feature, not "${id}".`);
  if (!existsSync(`upgrades/${id}.md`)) fail(`There's no upgrades/${id}.md. Write the recipe first.`);

  const to = values.to;
  const from = values.from ?? git("merge-base", "origin/main", to).trim();
  const patch = git("diff", "--full-index", "--binary", from, to, "--", ...diffPathspecs());
  if (!patch) fail(`Nothing changed between ${from} and ${to} outside the paths patches leave out.`);

  const uncommitted = lines(git("status", "--porcelain", "--", ...diffPathspecs()));
  if (uncommitted.length > 0) {
    console.warn(`These uncommitted changes aren't in the patch, which is made from commits:\n${uncommitted.join("\n")}`);
  }

  writeFileSync(`upgrades/${id}.patch`, patch);
  console.log(`Wrote upgrades/${id}.patch (${from.slice(0, 7)}..${to}), changing:`);
  for (const file of parsePatch(patch)) {
    console.log(`  ${file.status.padEnd(8)} ${file.oldPath === file.newPath ? file.newPath : `${file.oldPath} -> ${file.newPath}`}`);
  }
}

function check() {
  const mergeBase = git("merge-base", values.base, "HEAD").trim();
  const patchFiles = (filter: string) =>
    lines(git("diff", "--name-only", "--no-renames", `--diff-filter=${filter}`, mergeBase, "HEAD", "--", "upgrades/*.patch"));

  const problems: string[] = [];
  for (const path of patchFiles("DM")) {
    problems.push(`${path} is already on ${values.base}, and patches are append-only: make a new recipe instead.`);
  }

  const added: AddedPatch[] = patchFiles("A").map((path) => ({
    id: path.replace(/^upgrades\//, "").replace(/\.patch$/, ""),
    files: parsePatch(readFileSync(path, "utf-8")),
  }));
  if (added.length > 0) {
    const changed = lines(git("diff", "--name-only", "--no-renames", mergeBase, "HEAD"));
    const headBlob = (path: string) => {
      try {
        return git("rev-parse", "--verify", "--quiet", `HEAD:${path}`).trim();
      } catch {
        return undefined;
      }
    };
    problems.push(...checkAddedPatches(added, changed, headBlob));
  }

  if (problems.length > 0) {
    fail(
      `${problems.join("\n")}\n\nRemake a recipe's patch with: node upgrades/make-patch.ts <recipe-id>` +
        " (with --from and --to if the PR has more than one).",
    );
  }
  console.log(added.length > 0 ? `Checked ${added.map(({ id }) => `${id}.patch`).join(", ")}.` : "No patches added.");
}

if (values.check) {
  check();
} else if (positionals.length === 1) {
  makePatch(positionals[0]);
} else {
  fail("Usage: node upgrades/make-patch.ts <recipe-id> [--from <rev>] [--to <rev>] | --check [--base <rev>]");
}
