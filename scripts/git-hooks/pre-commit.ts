/** Formats the files being committed, and commits the result. */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { git, gitBuffer } from "./git.ts";

const OXFMT = "node_modules/.bin/oxfmt";

function fail(message: string): never {
  console.error(`pre-commit: ${message}\nTo commit anyway, use --no-verify.`);
  process.exit(1);
}

/** Formats files with no unstaged edits, in place, and stages the result. */
function formatWhole(paths: string[]) {
  const { status } = spawnSync(
    OXFMT,
    // "./" keeps a path that starts with "-" or "!" from being read as something else.
    ["--no-error-on-unmatched-pattern", ...paths.map((path) => `./${path}`)],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  if (status !== 0) fail("oxfmt couldn't format the staged files.");
  git(
    ["add", "--pathspec-from-file=-", "--pathspec-file-nul"],
    paths.map((path) => `:(literal)${path}`).join("\0"),
  );
}

/** Formats only the staged part of a file, leaving the working copy and its unstaged edits alone. */
function formatStagedPart(path: string, mode: string) {
  const before = gitBuffer(["cat-file", "blob", `:${path}`]);
  const result = spawnSync(OXFMT, [`--stdin-filepath=${path}`], {
    input: before,
    maxBuffer: 1024 ** 3,
  });
  if (result.status !== 0) {
    const error = result.stderr.toString();
    if (error.includes("Unsupported file type")) return;
    fail(`oxfmt couldn't format ${path}:\n${error}`);
  }
  if (result.stdout.equals(before)) return;
  const blob = git(["hash-object", "-w", "--stdin"], result.stdout).trim();
  git(["update-index", "--cacheinfo", `${mode},${blob},${path}`]);
}

// Each staged file's mode, by path. Regular files only: no deletions, symlinks or submodules.
// `--raw -z` alternates between ":<old mode> <new mode> <hashes> <status>" and the path.
const fields = git(["diff", "--cached", "--raw", "-z", "--no-renames", "--diff-filter=AM"]);
const staged = new Map(
  [...fields.matchAll(/:\d+ (100\d+) [^\0]*\0([^\0]+)\0/g)].map(
    ([, mode = "", path = ""]) => [path, mode] as const,
  ),
);

if (staged.size > 0) {
  if (!existsSync(OXFMT)) fail("oxfmt isn't installed. Run `pnpm install`.");
  const unstaged = new Set(git(["diff", "--name-only", "-z"]).split("\0"));
  const whole = [...staged.keys()].filter((path) => !unstaged.has(path));
  if (whole.length > 0) formatWhole(whole);
  for (const [path, mode] of staged) {
    if (unstaged.has(path)) formatStagedPart(path, mode);
  }
}
