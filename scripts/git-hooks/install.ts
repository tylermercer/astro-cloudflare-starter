/**
 * Turns on this repo's git hooks. `pnpm install` runs it. The setting goes in the clone's own git
 * config, which its worktrees share.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { git, tryGit } from "./git.ts";

const HOOKS_PATH = ".githooks";

// CI commits nothing, and an install outside a git checkout has no config to set.
if (!process.env.CI && tryGit(["rev-parse", "--git-dir"]) !== undefined) {
  const previous = tryGit(["config", "--get", "core.hooksPath"])?.trim();
  if (previous !== HOOKS_PATH) {
    const commonDir = git(["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim();
    const oldPath = previous || join(commonDir, "hooks");
    let oldHooks: string[] = [];
    try {
      oldHooks = readdirSync(oldPath).filter((name) => !name.endsWith(".sample"));
    } catch {
      // No hooks folder, so nothing is being replaced.
    }
    git(["config", "core.hooksPath", HOOKS_PATH]);
    console.log(`Git hooks now come from ${HOOKS_PATH}/.`);
    if (oldHooks.length > 0) {
      console.log(`These hooks in ${oldPath} no longer run: ${oldHooks.join(", ")}`);
    }
  }
}
