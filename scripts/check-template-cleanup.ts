// Template only (init.ts deletes it): runs init.ts's cleanup in CI, so the workflow in
// .github/workflows/template-cleanup.yml can check that a site made from the template still
// type checks, passes its tests and builds. Don't run it locally: it deletes the template's own
// files. Use a throwaway worktree if you need to.
import { cleanUpTemplate } from "./templateCleanup";

if (!process.env.CI) {
  console.error("This deletes the template's own files; it only runs in CI (set CI=true to override).");
  process.exit(1);
}

cleanUpTemplate();
console.log("Removed the template-only files and blocks.");
