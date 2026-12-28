/**
 * Helpers for recipe patches (`upgrades/NNNN-slug.patch`), shared by `make-patch.ts`, which makes
 * them in the template, and `apply-patch.ts`, which applies them in a site. Template only, like the
 * rest of upgrades/. Both scripts run with plain Node (no install), so imports here name `.ts` files
 * and use only type annotations Node can strip.
 */
import {
  stripTemplateOnly,
  TEMPLATE_MARKED_FILES,
  TEMPLATE_ONLY_PATHS,
  TEMPLATE_THEME_COLOR,
} from "../scripts/initSteps.ts";

/**
 * Paths a patch leaves out: the template-only paths `init.ts` deletes (the recipe itself among
 * them), AGENTS.md (which has template-only blocks, and whose changes a recipe gives in its own
 * AGENTS.md section), the lockfile (sites install the packages the recipe names and write their
 * own), and the PR demo path files. A trailing `*` matches any ending.
 */
export const PATCH_EXCLUDES = [
  ...TEMPLATE_ONLY_PATHS,
  "AGENTS.md",
  "pnpm-lock.yaml",
  ".env.pr-deploy.*",
];

/**
 * A file's text as `init.ts` leaves it in a new site: without its template-only blocks, if it's
 * one of the files `init.ts` strips them from. Patches diff these versions, so they don't bring the
 * blocks back, and their three-way merges start from what the site has.
 */
export function siteVersion(path: string, text: string): string {
  return TEMPLATE_MARKED_FILES.includes(path) ? stripTemplateOnly(text) : text;
}

/** Whether `init.ts` strips template-only blocks from this file. */
export function isMarkedFile(path: string): boolean {
  return TEMPLATE_MARKED_FILES.includes(path);
}

/** The pathspecs for `git diff` that leave out `PATCH_EXCLUDES`. */
export function diffPathspecs(): string[] {
  return [".", ...PATCH_EXCLUDES.map((path) => `:(exclude)${path}`)];
}

/** Whether a patch leaves out this path (repo-relative, with `/` separators). */
export function isExcluded(path: string): boolean {
  return PATCH_EXCLUDES.some((excluded) =>
    excluded.endsWith("*")
      ? path.startsWith(excluded.slice(0, -1))
      : path === excluded || path.startsWith(`${excluded}/`),
  );
}

/** The blob hash git writes for a file that doesn't exist on one side of a diff. */
const MISSING_BLOB = /^0+$/;

/** One file in a patch. */
export interface PatchFile {
  /** The path before the change; differs from `newPath` only for a rename. */
  oldPath: string;
  /** The path after the change. */
  newPath: string;
  /** The full hash of the file before the change; `undefined` if the patch creates it. */
  before: string | undefined;
  /** The full hash of the file after the change; `undefined` if the patch deletes it. */
  after: string | undefined;
  /** Whether the patch creates or deletes the file. */
  status: "added" | "deleted" | "modified" | "renamed";
}

/**
 * The files a `git diff --full-index` patch changes, in order. Reads the `diff --git` headers rather
 * than the `---`/`+++` lines, which binary changes don't have.
 */
export function parsePatch(patch: string): PatchFile[] {
  const files: PatchFile[] = [];
  let current: PatchFile | undefined;
  let inHunk = false;

  for (const line of patch.split("\n")) {
    if (line.startsWith("diff --git ")) {
      // `a/<path> b/<path>`: for anything but a rename the two paths are the same, so the header
      // splits in the middle even when the path has spaces. Renames are read from their own lines.
      const header = line.slice("diff --git ".length);
      const length = (header.length - "a/ b/".length) / 2;
      const path = header.slice(2, 2 + length);
      current = {
        oldPath: path,
        newPath: path,
        before: undefined,
        after: undefined,
        status: "modified",
      };
      files.push(current);
      inHunk = false;
    } else if (!current || inHunk) {
      continue;
    } else if (line.startsWith("@@") || line === "GIT binary patch") {
      inHunk = true;
    } else if (line.startsWith("new file mode")) {
      current.status = "added";
    } else if (line.startsWith("deleted file mode")) {
      current.status = "deleted";
    } else if (line.startsWith("rename from ")) {
      current.oldPath = line.slice("rename from ".length);
      current.status = "renamed";
    } else if (line.startsWith("rename to ")) {
      current.newPath = line.slice("rename to ".length);
    } else if (line.startsWith("index ")) {
      const [before = "", after = ""] = (line.slice("index ".length).split(" ")[0] ?? "").split(
        "..",
      );
      current.before = MISSING_BLOB.test(before) ? undefined : before;
      current.after = MISSING_BLOB.test(after) ? undefined : after;
    }
  }
  return files;
}

/**
 * The paths `git apply` couldn't apply at all, from its error output: files the site doesn't have
 * (to change, rename or delete), or already has (where the patch would create one without a base
 * to merge against). Files that merged with conflicts aren't errors.
 */
export function failedPaths(stderr: string): string[] {
  const paths = new Set<string>();
  for (const line of stderr.split("\n")) {
    const match =
      /^error: (.+): (?:does not exist in index|already exists in (?:index|working directory)|No such file or directory|patch does not apply|does not match index)$/.exec(
        line,
      );
    if (match?.[1]) paths.add(match[1]);
  }
  return [...paths];
}

/** The values `init.ts` replaces in a new site, which a patch from the template still has. */
export const TEMPLATE_VALUES = ["astroflare", "tmercer", TEMPLATE_THEME_COLOR];

export interface TemplateMention {
  path: string;
  line: string;
}

/**
 * The lines a patch adds that name one of `TEMPLATE_VALUES` (in any letter case), so that the
 * agent applying it can change them to the site's own. Only files in `paths`, if given.
 */
export function templateMentions(patch: string, paths?: ReadonlySet<string>): TemplateMention[] {
  const pattern = new RegExp(TEMPLATE_VALUES.join("|"), "i");
  const mentions: TemplateMention[] = [];
  const files = parsePatch(patch);
  let fileIndex = -1;
  let inHunk = false;

  for (const line of patch.split("\n")) {
    if (line.startsWith("diff --git ")) {
      fileIndex += 1;
      inHunk = false;
    } else if (line.startsWith("@@")) {
      inHunk = true;
    } else if (inHunk && line.startsWith("+") && pattern.test(line)) {
      const path = files[fileIndex]?.newPath;
      if (path !== undefined && (!paths || paths.has(path)))
        mentions.push({ path, line: line.slice(1) });
    }
  }
  return mentions;
}

/**
 * A patch's id, its file name without `.patch`: a recipe's id (`0027-some-feature`) for the patch
 * that adds the feature, or the id and a revision (`0027-some-feature.r2`) for the patch that
 * revises it. `undefined` if it's neither.
 */
export function parsePatchId(id: string): { recipe: string; revision: number } | undefined {
  const match = /^(\d{4}-[a-z0-9-]+)(?:\.r(\d+))?$/.exec(id);
  if (!match?.[1]) return undefined;
  if (match[2] === undefined) return { recipe: match[1], revision: 1 };
  // Revision 1 is the recipe as first written, whose patch has no suffix.
  const revision = Number(match[2]);
  return revision >= 2 ? { recipe: match[1], revision } : undefined;
}

/** Orders patch ids as they apply: by recipe, then each recipe's revisions in number order. */
export function comparePatchIds(a: string, b: string): number {
  const [pa, pb] = [parsePatchId(a), parsePatchId(b)];
  if (!pa || !pb) return a.localeCompare(b);
  return pa.recipe.localeCompare(pb.recipe) || pa.revision - pb.revision;
}

export interface AddedPatch {
  /** The patch's id, such as `0027-some-feature` or `0027-some-feature.r2`: see `parsePatchId`. */
  id: string;
  files: PatchFile[];
}

/**
 * The problems with the patches a pull request adds, or none:
 *
 * - each file a patch changes must be, in the PR's head, the version the patch ends at (or gone,
 *   if it deletes it), or the patch is stale. Where two patches change the same file, the later
 *   one's must match, by recipe and then revision (`comparePatchIds`).
 * - each file the PR changes outside `PATCH_EXCLUDES` must be in one of the patches.
 *
 * `headBlob` gives a path's blob hash in the PR's head, or `undefined` if it doesn't exist there.
 */
export function checkAddedPatches(
  patches: AddedPatch[],
  changedPaths: string[],
  headBlob: (path: string) => string | undefined,
): string[] {
  const problems: string[] = [];
  const sorted = [...patches].sort((a, b) => comparePatchIds(a.id, b.id));

  // The last patch (in recipe order) to touch each path decides what the head should have there.
  const last = new Map<string, { id: string; blob: string | undefined }>();
  for (const { id, files } of sorted) {
    for (const file of files) {
      if (file.oldPath !== file.newPath) last.set(file.oldPath, { id, blob: undefined });
      last.set(file.newPath, { id, blob: file.after });
    }
  }
  for (const [path, { id, blob }] of last) {
    const head = headBlob(path);
    if (head !== blob) {
      problems.push(
        blob === undefined
          ? `${id}.patch deletes ${path}, but the PR has it.`
          : head === undefined
            ? `${id}.patch ends with ${path}, but the PR doesn't have it.`
            : `${id}.patch is stale for ${path}: the PR has changed it since the patch was made.`,
      );
    }
  }

  for (const path of changedPaths) {
    if (!isExcluded(path) && !last.has(path)) {
      problems.push(`The PR changes ${path}, but none of the patches it adds do.`);
    }
  }
  return problems;
}
