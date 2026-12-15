import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  appendAstroflareSection,
  createManifest,
  recipeIds,
  recipeRevision,
  stripTemplateOnly,
  TEMPLATE_MARKED_FILES,
  TEMPLATE_ONLY_PATHS,
} from "./initSteps";

/**
 * Removes what only matters while maintaining the template, in the site at `root`: records the
 * site's upgrade recipes (all of them, since it starts with every feature) in astroflare.json,
 * strips the template-only blocks from the marked files, adds the Astroflare section to AGENTS.md,
 * and deletes the template-only paths. `init.ts` runs it when a site is made, and the template's
 * CI runs it (scripts/check-template-cleanup.ts) to check the result still builds.
 */
export function cleanUpTemplate(root = "."): void {
  const at = (path: string) => join(root, path);

  const recipes = recipeIds(readdirSync(at("upgrades"))).map((id) => ({
    id,
    revision: recipeRevision(readFileSync(at(`upgrades/${id}.md`), "utf-8")),
  }));
  writeFileSync(at("astroflare.json"), JSON.stringify(createManifest(recipes), null, 2) + "\n");

  for (const path of TEMPLATE_MARKED_FILES) {
    const stripped = stripTemplateOnly(readFileSync(at(path), "utf-8"));
    writeFileSync(at(path), path === "AGENTS.md" ? appendAstroflareSection(stripped) : stripped);
  }

  for (const path of TEMPLATE_ONLY_PATHS) {
    rmSync(at(path), { recursive: true, force: true });
  }
  // Sites keep a design-docs folder for their own designs.
  mkdirSync(at("design-docs"), { recursive: true });
  writeFileSync(at("design-docs/.gitkeep"), "");
}
