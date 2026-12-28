// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TEMPLATE_ONLY_PATHS } from "./initSteps";
import { cleanUpTemplate } from "./templateCleanup";

describe("cleanUpTemplate", () => {
  let root: string;
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const read = (path: string) => readFileSync(join(root, path), "utf-8");

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "template-cleanup-"));
    write("upgrades/0001-first.md", "");
    write("upgrades/0002-second.md", "---\nid: 0002-second\nrevision: 2\n---\n");
    write("upgrades/README.md", "");
    write("design-docs/plan.md", "");
    write("src/pages/recipes/index.astro", "");
    write(".github/workflows/template-cleanup.yml", "");
    write("scripts/check-template-cleanup.ts", "");
    write(
      "AGENTS.md",
      "# Agent Instructions\n\n<!-- template-only:start -->\nTemplate notes\n<!-- template-only:end -->\n",
    );
    write(
      "src/layouts/Base.astro",
      '<nav>\n<!-- template-only:start -->\n<a href="/recipes/">Recipes</a>\n<!-- template-only:end -->\n</nav>\n',
    );
    write(
      "src/pages/index.astro",
      "---\n// template-only:start\nimport RecipePrompts from './recipes/_RecipePrompts.astro';\n// template-only:end\n---\n<main>\n<!-- template-only:start -->\n<RecipePrompts />\n<!-- template-only:end -->\n</main>\n",
    );
    write(
      "wrangler.jsonc",
      '{\n  "name": "site",\n  // template-only:start\n  "routes": [{ "pattern": "astroflare.tylermercer.net", "custom_domain": true }],\n  // template-only:end\n  "preview_urls": true\n}\n',
    );
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("records every recipe as applied, at its revision", () => {
    cleanUpTemplate(root);
    expect(JSON.parse(read("astroflare.json")).recipes).toEqual({
      "0001-first": { status: "applied", revision: 1 },
      "0002-second": { status: "applied", revision: 2 },
    });
  });

  it("strips template-only blocks and adds the Astroflare section to AGENTS.md", () => {
    cleanUpTemplate(root);
    expect(read("src/layouts/Base.astro")).toBe("<nav>\n</nav>\n");
    expect(read("src/pages/index.astro")).toBe("---\n---\n<main>\n</main>\n");
    expect(read("wrangler.jsonc")).toBe('{\n  "name": "site",\n  "preview_urls": true\n}\n');
    expect(read("AGENTS.md")).not.toContain("Template notes");
    expect(read("AGENTS.md")).toContain("Astroflare");
  });

  it("deletes the template-only paths and keeps an empty design-docs folder", () => {
    cleanUpTemplate(root);
    for (const path of TEMPLATE_ONLY_PATHS.filter((path) => path !== "design-docs")) {
      expect(existsSync(join(root, path)), path).toBe(false);
    }
    expect(existsSync(join(root, "design-docs/plan.md"))).toBe(false);
    expect(read("design-docs/.gitkeep")).toBe("");
  });
});
