// Template only (init.ts deletes it): runs init.ts's cleanup in CI, so the workflow in
// .github/workflows/template-cleanup.yml can check that a site made from the template still
// type checks, passes its tests and builds. Don't run it locally: it deletes the template's own
// files. Use a throwaway worktree if you need to.
import { readFileSync, writeFileSync } from "node:fs";
import { setSiteUrl } from "./initSteps";
import { cleanUpTemplate } from "./templateCleanup";

if (!process.env.CI) {
  console.error(
    "This deletes the template's own files; it only runs in CI (set CI=true to override).",
  );
  process.exit(1);
}

cleanUpTemplate();
// init.ts points a new site at its own workers.dev URL. Leaving the template's would check the
// cleaned-up site against the template's production sitemap (anti-linkrot), whose recipe pages
// were just removed. A workers.dev URL with no Worker behind it answers 404, so the build warns
// that production has no sitemap yet, as a new site's does before its first deploy. (A host that
// doesn't resolve would fail it, since CI builds are strict.)
writeFileSync(
  "astro.config.ts",
  setSiteUrl(
    readFileSync("astro.config.ts", "utf-8"),
    "https://template-cleanup-check.tmercer.workers.dev",
  ),
);
console.log("Removed the template-only files and blocks.");
