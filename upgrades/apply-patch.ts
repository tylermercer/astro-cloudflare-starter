/**
 * Applies a recipe's patch to a site, merging three ways where the site has changed the same files.
 * Run it from inside the site, with the template's checkout or clone (no install needed):
 *
 *   node ../astroflare/upgrades/apply-patch.ts <recipe-id>
 *   node ../astroflare/upgrades/apply-patch.ts <recipe-id>.r<N>
 *
 * The second applies the patch for revision N of a recipe (see upgrades/README.md, "Revisions").
 *
 * It fetches the template's objects into the site, so git has the versions of each file the patch
 * starts and ends at, then runs `git apply --3way`. Files the site has moved, deleted or (for a new
 * file) already has can't be applied at all; it leaves those out and applies the rest. Then it says
 * which files applied cleanly, which have conflicts, which it left out, and which added lines name
 * the template's project name, subdomain or theme color. See upgrades/README.md, "Upgrading a site".
 *
 * `--template <dir>` names the template's checkout, if not the one this script is in.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  failedPaths,
  isMarkedFile,
  parsePatch,
  parsePatchId,
  siteVersion,
  templateMentions,
  type PatchFile,
} from "./patches.ts";

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf-8" }).trim();

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { template: { type: "string", default: fileURLToPath(new URL("..", import.meta.url)) } },
});
if (positionals.length !== 1)
  fail("Usage: node <template>/upgrades/apply-patch.ts <recipe-id>[.r<N>] [--template <dir>]");

const id = (positionals[0] ?? "").replace(/\.(patch|md)$/, "").replace(/^.*\//, "");
const template = realpathSync(resolve(values.template));
const patchPath = resolve(template, "upgrades", `${id}.patch`);
if (!existsSync(patchPath)) {
  const recipe = parsePatchId(id)?.recipe ?? id;
  fail(
    !existsSync(resolve(template, "upgrades", `${recipe}.md`))
      ? `There's no recipe ${recipe} in ${template}/upgrades.`
      : recipe === id
        ? `Recipe ${id} has no patch: follow its Steps by hand.`
        : `${id} has no patch: follow the revision's steps by hand.`,
  );
}

const site = git("rev-parse", "--show-toplevel");
if (realpathSync(site) === git("-C", template, "rev-parse", "--show-toplevel")) {
  fail("Run this from inside the site, not the template.");
}
if (git("status", "--porcelain", "--untracked-files=no")) {
  fail(
    "The site has uncommitted changes. Commit them first: each recipe should be its own commit.",
  );
}

// The patch names the versions of each file it starts and ends at; the site's repository needs them
// for a three-way merge. Older versions are missing from a shallow clone.
if (git("-C", template, "rev-parse", "--is-shallow-repository") === "true") {
  console.log("Fetching the template's history, which a three-way merge needs...");
  git("-C", template, "fetch", "--quiet", "--unshallow");
}
git("fetch", "--quiet", "--no-tags", template, "HEAD");

const patch = readFileSync(patchPath, "utf-8");
const files = parsePatch(patch);

/**
 * A marked file's version before the patch is the template's without its template-only blocks
 * (see `siteVersion`), which no commit has. Finds the template version it came from, and writes
 * the stripped text to the site's objects, so the three-way merge has it.
 */
function addSiteVersion(file: PatchFile) {
  const before = file.before;
  if (!before || !isMarkedFile(file.oldPath)) return;
  const has = spawnSync("git", ["cat-file", "-e", before]).status === 0;
  if (has) return;
  const commits = git("-C", template, "log", "--format=%H", "--", file.oldPath)
    .split("\n")
    .filter(Boolean);
  for (const commit of commits) {
    const show = spawnSync("git", ["-C", template, "show", `${commit}:${file.oldPath}`], {
      encoding: "utf-8",
    });
    if (show.status !== 0) continue;
    const text = siteVersion(file.oldPath, show.stdout);
    const hash = spawnSync("git", ["hash-object", "--stdin"], {
      input: text,
      encoding: "utf-8",
    }).stdout.trim();
    if (hash === before) {
      spawnSync("git", ["hash-object", "-w", "--stdin"], { input: text, encoding: "utf-8" });
      return;
    }
  }
}
files.forEach(addSiteVersion);
const excluded = new Set<string>();
let result = spawnSync("git", ["apply", "--3way", patchPath], { encoding: "utf-8" });

// `git apply` applies all or nothing: leave out the files it can't apply at all, and try again.
while (result.status !== 0) {
  const failed = failedPaths(result.stderr).filter((path) => !excluded.has(path));
  if (failed.length === 0) break;
  for (const path of failed) {
    excluded.add(path);
    // Leave out both sides of a rename.
    for (const file of files) {
      if (file.oldPath === path || file.newPath === path)
        excluded.add(file.oldPath).add(file.newPath);
    }
  }
  if (files.every((file) => excluded.has(file.newPath))) break;
  const excludes = [...excluded].map((path) => `--exclude=${path}`);
  result = spawnSync("git", ["apply", "--3way", ...excludes, patchPath], { encoding: "utf-8" });
}

const applied = files.filter((file) => !excluded.has(file.newPath) && !excluded.has(file.oldPath));
const conflicted = new Set(
  git("diff", "--name-only", "--diff-filter=U").split("\n").filter(Boolean),
);
if (result.status !== 0 && conflicted.size === 0 && applied.length > 0) {
  fail(`git apply failed:\n${result.stderr}`);
}

const clean = applied.filter((file) => !conflicted.has(file.newPath));
const leftOut = files.filter((file) => !applied.includes(file));
const describe = (file: (typeof files)[number]) =>
  `  ${file.status.padEnd(8)} ${file.oldPath === file.newPath ? file.newPath : `${file.oldPath} -> ${file.newPath}`}`;

console.log(applied.length > 0 ? `Applied ${id}.patch.` : `None of ${id}.patch applied.`);
if (clean.length > 0) console.log(`\nApplied cleanly:\n${clean.map(describe).join("\n")}`);
if (conflicted.size > 0) {
  console.log(
    `\nApplied with conflicts. Resolve the markers, keeping what the site has changed and what the recipe is for:\n${[...conflicted].map((path) => `  ${path}`).join("\n")}`,
  );
}
if (leftOut.length > 0) {
  console.log(
    `\nLeft out, because the site has moved or deleted the file, or (for a new one) already has it. Make these changes by hand, following the recipe's Steps:\n${leftOut.map(describe).join("\n")}`,
  );
}

const mentions = templateMentions(patch, new Set(applied.map((file) => file.newPath)));
if (mentions.length > 0) {
  console.log(
    `\nThese added lines name the template's project name, Workers subdomain or theme color. Change each to the site's own where it differs (a site on the template's Cloudflare account shares its subdomain):\n${mentions.map(({ path, line }) => `  ${path}: ${line.trim()}`).join("\n")}`,
  );
}

if (leftOut.length > 0) {
  console.log(`\nThe whole patch, for the files left out: ${patchPath}`);
}
console.log(
  parsePatchId(id)?.revision === 1
    ? "\nThen follow the rest of the recipe: anything its Steps do that the patch doesn't (such as adding packages), Adapting it, and its Check."
    : "\nThen follow the rest of the revision's entry under the recipe's Revisions, and the recipe's Check.",
);
