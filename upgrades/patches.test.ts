// @vitest-environment node
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import {
  checkAddedPatches,
  comparePatchIds,
  failedPaths,
  isExcluded,
  parsePatch,
  parsePatchId,
  templateMentions,
  type PatchFile,
} from "./patches";

/** Git without the user's settings, which could change its output (colors, prefixes). */
const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };

const A = "a".repeat(40);
const B = "b".repeat(40);
const C = "c".repeat(40);
const ZERO = "0".repeat(40);

const SAMPLE = `diff --git a/src/my file.ts b/src/my file.ts
index ${A}..${B} 100644
--- a/src/my file.ts
+++ b/src/my file.ts
@@ -1,2 +1,3 @@
 one
+diff --git a/not/a/header b/not/a/header
+name = "astroflare"
diff --git a/new.ts b/new.ts
new file mode 100644
index ${ZERO}..${C}
--- /dev/null
+++ b/new.ts
@@ -0,0 +1 @@
+const color = "#cc5500";
diff --git a/gone.ts b/gone.ts
deleted file mode 100644
index ${A}..${ZERO}
--- a/gone.ts
+++ /dev/null
@@ -1 +0,0 @@
-tmercer
diff --git a/old.ts b/renamed.ts
similarity index 90%
rename from old.ts
rename to renamed.ts
index ${B}..${C} 100644
--- a/old.ts
+++ b/renamed.ts
@@ -1 +1 @@
-x
+y
diff --git a/icon.png b/icon.png
index ${A}..${B} 100644
GIT binary patch
literal 3
Kcmb1QWB>pF

literal 3
Kcmb1QWB>pF
`;

describe("parsePatch", () => {
  it("reads each file's paths, versions and status", () => {
    expect(parsePatch(SAMPLE)).toEqual<PatchFile[]>([
      {
        oldPath: "src/my file.ts",
        newPath: "src/my file.ts",
        before: A,
        after: B,
        status: "modified",
      },
      { oldPath: "new.ts", newPath: "new.ts", before: undefined, after: C, status: "added" },
      { oldPath: "gone.ts", newPath: "gone.ts", before: A, after: undefined, status: "deleted" },
      { oldPath: "old.ts", newPath: "renamed.ts", before: B, after: C, status: "renamed" },
      { oldPath: "icon.png", newPath: "icon.png", before: A, after: B, status: "modified" },
    ]);
  });
});

describe("templateMentions", () => {
  it("finds added lines naming the template's values, in any case", () => {
    expect(templateMentions(SAMPLE)).toEqual([
      { path: "src/my file.ts", line: 'name = "astroflare"' },
      { path: "new.ts", line: 'const color = "#cc5500";' },
    ]);
  });

  it("only looks in the files given", () => {
    expect(templateMentions(SAMPLE, new Set(["new.ts"]))).toEqual([
      { path: "new.ts", line: 'const color = "#cc5500";' },
    ]);
  });
});

describe("isExcluded", () => {
  it.each([
    ["upgrades/0027-x.md", true],
    ["src/pages/recipes/index.astro", true],
    ["AGENTS.md", true],
    ["pnpm-lock.yaml", true],
    [".env.pr-deploy.some-branch", true],
    ["src/AGENTS.md", false],
    ["upgrades-elsewhere/x", false],
    ["src/pages/index.astro", false],
  ])("%s: %s", (path, expected) => {
    expect(isExcluded(path)).toBe(expected);
  });
});

describe("failedPaths", () => {
  it("reads the files git apply couldn't apply, but not the ones with conflicts", () => {
    const stderr = [
      "Performing three-way merge...",
      "Applied patch to 'x.txt' with conflicts.",
      "error: del.txt: does not exist in index",
      "error: new file.txt: already exists in working directory",
      "error: patch failed: z.txt:1",
      "error: z.txt: patch does not apply",
      "error: del.txt: does not exist in index",
    ].join("\n");
    expect(failedPaths(stderr)).toEqual(["del.txt", "new file.txt", "z.txt"]);
  });
});

describe("checkAddedPatches", () => {
  const file = (path: string, after: string | undefined): PatchFile => ({
    oldPath: path,
    newPath: path,
    before: A,
    after,
    status: after ? "modified" : "deleted",
  });
  const head: Record<string, string> = { "a.ts": B, "b.ts": C };
  const headBlob = (path: string) => head[path];

  it("passes when the patches match the head and cover the PR", () => {
    const patches = [{ id: "0027-x", files: [file("a.ts", B), file("gone.ts", undefined)] }];
    expect(
      checkAddedPatches(patches, ["a.ts", "gone.ts", "upgrades/0027-x.md", "AGENTS.md"], headBlob),
    ).toEqual([]);
  });

  it("finds a stale file, a deleted file the PR still has and a file missing from the patches", () => {
    const patches = [{ id: "0027-x", files: [file("a.ts", C), file("b.ts", undefined)] }];
    expect(checkAddedPatches(patches, ["a.ts", "b.ts", "c.ts"], headBlob)).toEqual([
      "0027-x.patch is stale for a.ts: the PR has changed it since the patch was made.",
      "0027-x.patch deletes b.ts, but the PR has it.",
      "The PR changes c.ts, but none of the patches it adds do.",
    ]);
  });

  it("holds the later recipe's patch to the head where two change the same file", () => {
    const patches = [
      { id: "0028-y", files: [file("a.ts", B)] },
      { id: "0027-x", files: [file("a.ts", C)] },
    ];
    expect(checkAddedPatches(patches, ["a.ts"], headBlob)).toEqual([]);
  });

  it("holds a recipe's later revision to the head where two change the same file", () => {
    const patches = [
      { id: "0027-x.r3", files: [file("a.ts", B)] },
      { id: "0027-x.r2", files: [file("a.ts", C)] },
    ];
    expect(checkAddedPatches(patches, ["a.ts"], headBlob)).toEqual([]);
  });
});

describe("parsePatchId", () => {
  it("reads a recipe's patch as revision 1, and a revision's patch by its suffix", () => {
    expect(parsePatchId("0005-wrangler-config")).toEqual({
      recipe: "0005-wrangler-config",
      revision: 1,
    });
    expect(parsePatchId("0005-wrangler-config.r2")).toEqual({
      recipe: "0005-wrangler-config",
      revision: 2,
    });
  });

  it("refuses anything else, including an explicit .r1", () => {
    for (const id of [
      "0005-wrangler-config.r1",
      "0005-wrangler-config.r0",
      "5-short",
      "0005-x.patch",
      "0005-x.rtwo",
    ]) {
      expect(parsePatchId(id), id).toBeUndefined();
    }
  });
});

describe("comparePatchIds", () => {
  it("orders by recipe, then revisions by number", () => {
    expect(["0031-b", "0005-a.r10", "0005-a.r2", "0005-a"].sort(comparePatchIds)).toEqual([
      "0005-a",
      "0005-a.r2",
      "0005-a.r10",
      "0031-b",
    ]);
  });
});

// The scripts, end to end, on throwaway template and site repos.
describe("make-patch.ts and apply-patch.ts", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = mkdtempSync(join(tmpdir(), "recipe-patches-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const env = {
    ...gitEnv,
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", ["-c", "init.defaultBranch=main", ...args], {
      cwd,
      env,
      encoding: "utf-8",
    }).trim();
  const write = (dir: string, files: Record<string, string | undefined>) => {
    for (const [path, content] of Object.entries(files)) {
      if (content === undefined) {
        rmSync(join(dir, path), { force: true });
      } else {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), content);
      }
    }
  };
  const commit = (dir: string, message: string) => {
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", message);
    return git(dir, "rev-parse", "HEAD");
  };
  const node = (cwd: string, script: string, ...args: string[]) =>
    spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: "utf-8" });

  const layout = (recipesLink: string, nav: string) =>
    `<header>\n<!-- template-only:start -->\n<a href="/recipes/">${recipesLink}</a>\n<!-- template-only:end -->\n${nav}</header>\n<main>\n<slot />\n</main>\n`;
  const base = {
    "src/a.ts": "one\ntwo\nthree\nfour\nfive\n",
    "src/b.ts": "alpha\nbeta\n",
    "src/gone.ts": "remove me\n",
    "wrangler.jsonc": '{\n  "name": "astroflare"\n}\n',
    "AGENTS.md": "# Agents\n",
    // One of the files init.ts strips template-only blocks from (TEMPLATE_MARKED_FILES).
    "src/layouts/Base.astro": layout("Recipes", ""),
  };

  // The template: a base commit, then a feature with its recipe.
  const template = join(root, "template");
  mkdirSync(template);
  git(template, "init", "-q");
  write(template, {
    ...base,
    "scripts/initSteps.ts": readFileSync(join(here, "../scripts/initSteps.ts"), "utf-8"),
  });
  for (const name of ["patches.ts", "make-patch.ts", "apply-patch.ts"]) {
    write(template, { [`upgrades/${name}`]: readFileSync(join(here, name), "utf-8") });
  }
  const baseCommit = commit(template, "base");
  write(template, {
    "src/a.ts": "one\ntwo\nTHREE from the template\nfour\nfive\n",
    "src/b.ts": "alpha\nbeta\ngamma\n",
    "src/gone.ts": "remove me, changed\n",
    "src/new.ts": "export const subdomain = 'tmercer';\n",
    "src/layouts/Base.astro": layout("Upgrade recipes", "<nav>Site nav</nav>\n"),
    "AGENTS.md": "# Agents\n\nA template note.\n",
    "pnpm-lock.yaml": "lockfileVersion: 9\n",
    "upgrades/0001-feature.md": "# The recipe\n",
  });
  commit(template, "feature");

  it("makes a patch without the excluded paths or template-only blocks", () => {
    const result = node(template, "upgrades/make-patch.ts", "0001-feature", "--from", baseCommit);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(
      "Diffed without their template-only blocks, as init.ts leaves them: src/layouts/Base.astro",
    );
    const patch = readFileSync(join(template, "upgrades/0001-feature.patch"), "utf-8");
    const files = parsePatch(patch);
    expect(files.map((file) => file.newPath)).toEqual([
      "src/a.ts",
      "src/b.ts",
      "src/gone.ts",
      "src/layouts/Base.astro",
      "src/new.ts",
    ]);
    expect(patch).toContain("+<nav>Site nav</nav>");
    expect(patch).not.toContain("template-only");
    expect(patch).not.toContain("recipes");
    commit(template, "patch");
  });

  it("passes the check, then fails it once the patch is stale", () => {
    const passed = node(template, "upgrades/make-patch.ts", "--check", "--base", baseCommit);
    expect(passed.status, passed.stderr).toBe(0);

    // A change only inside a template-only block is nothing a site would get.
    write(template, {
      "src/layouts/Base.astro": layout("All the recipes", "<nav>Site nav</nav>\n"),
    });
    commit(template, "template-only tweak");
    const stillPassed = node(template, "upgrades/make-patch.ts", "--check", "--base", baseCommit);
    expect(stillPassed.status, stillPassed.stderr).toBe(0);

    write(template, { "src/b.ts": "alpha\nbeta\ngamma, after review\n" });
    const stale = commit(template, "review fix");
    const failed = node(template, "upgrades/make-patch.ts", "--check", "--base", baseCommit);
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain("0001-feature.patch is stale for src/b.ts");

    // Put the patch back in step for the tests below.
    git(template, "reset", "-q", "--hard", `${stale}~1`);
  });

  it("applies it to a site that has diverged, merging three ways", () => {
    const site = join(root, "site");
    mkdirSync(site);
    git(site, "init", "-q");
    write(site, {
      ...base,
      "src/a.ts": "one\ntwo\nthree, as the site has it\nfour\nfive\n",
      "src/gone.ts": undefined,
      "wrangler.jsonc": '{\n  "name": "my-site"\n}\n',
      // As init.ts left it, without the template-only block, and with a change of the site's close
      // enough to the template's that only a three-way merge applies both.
      "src/layouts/Base.astro": '<header>\n</header>\n<main>\n<slot name="site" />\n</main>\n',
    });
    commit(site, "site");

    write(site, { "src/b.ts": "uncommitted\n" });
    const dirty = node(site, join(template, "upgrades/apply-patch.ts"), "0001-feature");
    expect(dirty.status).toBe(2);
    expect(dirty.stderr).toContain("uncommitted changes");
    git(site, "checkout", "--", "src/b.ts");

    const result = node(site, join(template, "upgrades/apply-patch.ts"), "0001-feature");
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(
      /Applied cleanly:\n {2}modified src\/b\.ts\n {2}modified src\/layouts\/Base\.astro\n {2}added {4}src\/new\.ts/,
    );
    expect(result.stdout).toMatch(/Applied with conflicts.*\n {2}src\/a\.ts/);
    expect(result.stdout).toMatch(/Left out.*\n {2}modified src\/gone\.ts/);
    expect(result.stdout).toContain("src/new.ts: export const subdomain = 'tmercer';");

    expect(readFileSync(join(site, "src/b.ts"), "utf-8")).toBe("alpha\nbeta\ngamma\n");
    // The template's change, without bringing back the block init.ts removed.
    expect(readFileSync(join(site, "src/layouts/Base.astro"), "utf-8")).toBe(
      '<header>\n<nav>Site nav</nav>\n</header>\n<main>\n<slot name="site" />\n</main>\n',
    );
    expect(readFileSync(join(site, "src/a.ts"), "utf-8")).toContain(
      "<<<<<<< ours\nthree, as the site has it\n=======\nTHREE from the template\n>>>>>>> theirs\n",
    );
    expect(git(site, "status", "--porcelain")).toBe(
      ["UU src/a.ts", "M  src/b.ts", "M  src/layouts/Base.astro", "A  src/new.ts"].join("\n"),
    );
  });
});
