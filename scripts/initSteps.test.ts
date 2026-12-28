// @vitest-environment node
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  appendAstroflareSection,
  CF_ACCOUNT_TOKENS_URL,
  createManifest,
  openCommand,
  recipeIds,
  recipeRevision,
  removeRepoGuard,
  replaceThemeColor,
  setSiteUrl,
  stripTemplateOnly,
  TEMPLATE_MARKED_FILES,
  isTemplateOnlyStart,
  TEMPLATE_ONLY_PATHS,
  TEMPLATE_REPO_URL,
  TEMPLATE_THEME_COLOR,
  workersDevUrl,
  workersDevHost,
  workerTokenSteps,
  setWorkersDevHost,
} from "./initSteps";

describe("stripTemplateOnly", () => {
  it("removes blocks marked with line comments, as in an Astro file's frontmatter", () => {
    const text = [
      "---",
      "import A from './A';",
      "// template-only:start",
      "import B from './B';",
      "// template-only:end",
      "---",
      "<A />",
    ].join("\n");
    expect(stripTemplateOnly(text)).toBe(
      ["---", "import A from './A';", "---", "<A />"].join("\n"),
    );
  });

  it("returns text without markers unchanged", () => {
    expect(stripTemplateOnly("# Title\n\nBody\n")).toBe("# Title\n\nBody\n");
  });

  it("removes a block, its markers and the blank line after it", () => {
    const text = [
      "# Title",
      "",
      "<!-- template-only:start -->",
      "## Maintaining the template",
      "",
      "Rules.",
      "<!-- template-only:end -->",
      "",
      "## Next",
      "",
    ].join("\n");
    expect(stripTemplateOnly(text)).toBe("# Title\n\n## Next\n");
  });

  it("removes several blocks", () => {
    const S = "<!-- template-only:start -->";
    const E = "<!-- template-only:end -->";
    const text = ["a", S, "x", E, "b", S, "y", E, "c"].join("\n");
    expect(stripTemplateOnly(text)).toBe("a\nb\nc");
  });

  it("removes a block at the end of the text, keeping the final newline", () => {
    expect(
      stripTemplateOnly("a\n<!-- template-only:start -->\nx\n<!-- template-only:end -->\n"),
    ).toBe("a\n");
  });

  it("ignores markers that aren't alone on their line", () => {
    const text = "Use `<!-- template-only:start -->` and `<!-- template-only:end -->` markers.\n";
    expect(stripTemplateOnly(text)).toBe(text);
  });

  it("lets a block mention the markers", () => {
    const text = [
      "a",
      "<!-- template-only:start -->",
      "Wrap text in `<!-- template-only:start -->` markers.",
      "<!-- template-only:end -->",
      "b",
    ].join("\n");
    expect(stripTemplateOnly(text)).toBe("a\nb");
  });

  it("throws on an end marker without a start marker", () => {
    expect(() => stripTemplateOnly("a\n<!-- template-only:end -->")).toThrow(/without a/);
  });

  it("throws on a start marker without an end marker", () => {
    expect(() => stripTemplateOnly("<!-- template-only:start -->\na")).toThrow(/without a/);
  });

  it("throws on nested blocks", () => {
    const text = [
      "<!-- template-only:start -->",
      "<!-- template-only:start -->",
      "<!-- template-only:end -->",
      "<!-- template-only:end -->",
    ].join("\n");
    expect(() => stripTemplateOnly(text)).toThrow(/inside another/);
  });
});

describe("workerTokenSteps", () => {
  it("scopes the token to the named Worker, starting from the account's token page", () => {
    const steps = workerTokenSteps("my-site");
    expect(steps[0]).toContain(CF_ACCOUNT_TOKENS_URL);
    expect(steps.join("\n")).toContain('"Specified Workers", and pick "my-site"');
    expect(steps.join("\n")).toContain('"Deploy my-site"');
  });
});

describe("recipeIds", () => {
  it("keeps only recipe files, in number order, without the extension", () => {
    expect(
      recipeIds(["README.md", "0002-b.md", "0001-a-b.md", "notes.txt", "12-short.md"]),
    ).toEqual(["0001-a-b", "0002-b"]);
  });

  it("returns nothing for an empty folder", () => {
    expect(recipeIds([])).toEqual([]);
  });
});

describe("recipeRevision", () => {
  const recipe = (fields: string) =>
    `---\nid: 0001-a\n${fields}opt-in: false\n---\n\n## What and why\n\nrevision: 9\n`;

  it("reads the revision from the frontmatter", () => {
    expect(recipeRevision(recipe("revision: 3\n"))).toBe(3);
  });

  it("is 1 for a recipe without one, ignoring the body", () => {
    expect(recipeRevision(recipe(""))).toBe(1);
  });

  it("refuses a revision that isn't a whole number from 1", () => {
    expect(() => recipeRevision(recipe("revision: 0\n"))).toThrow();
    expect(() => recipeRevision(recipe("revision: two\n"))).toThrow();
  });
});

describe("createManifest", () => {
  it("marks every recipe applied, at its revision", () => {
    expect(
      createManifest([
        { id: "0001-a", revision: 1 },
        { id: "0002-b", revision: 2 },
      ]),
    ).toEqual({
      template: TEMPLATE_REPO_URL,
      recipes: {
        "0001-a": { status: "applied", revision: 1 },
        "0002-b": { status: "applied", revision: 2 },
      },
    });
  });
});

describe("appendAstroflareSection", () => {
  it("adds the section after one blank line", () => {
    const result = appendAstroflareSection("# Agent Instructions\n\nStuff\n\n\n");
    expect(result.startsWith("# Agent Instructions\n\nStuff\n\n## Astroflare\n")).toBe(true);
    expect(result).toContain("astroflare.json");
    expect(result.endsWith("\n")).toBe(true);
  });
});

describe("openCommand", () => {
  it("uses open on macOS, start on Windows and xdg-open elsewhere", () => {
    expect(openCommand("darwin")).toEqual(["open"]);
    expect(openCommand("win32")).toEqual(["cmd", "/c", "start", ""]);
    expect(openCommand("linux")).toEqual(["xdg-open"]);
  });
});

describe("removeRepoGuard", () => {
  it("removes the guard line and nothing else", () => {
    const workflow = [
      "jobs:",
      "  build:",
      "    if: github.repository == 'tylermercer/astro-cloudflare-starter' # prevents failure before init; removed via init.ts",
      "    runs-on: ubuntu-latest",
    ].join("\n");
    expect(removeRepoGuard(workflow)).toBe("jobs:\n  build:\n    runs-on: ubuntu-latest");
  });

  it("leaves a workflow without the guard unchanged", () => {
    expect(removeRepoGuard("jobs:\n  build:\n")).toBe("jobs:\n  build:\n");
  });
});

describe("workersDevUrl", () => {
  it("builds the workers.dev URL from the project name and the account's subdomain", () => {
    expect(workersDevUrl("my-site", "me")).toBe("https://my-site.me.workers.dev");
  });
});

describe("workersDevHost", () => {
  it("builds the workers.dev host from the project name and the account's subdomain", () => {
    expect(workersDevHost("my-site", "me")).toBe("my-site.me.workers.dev");
  });
});

describe("setWorkersDevHost", () => {
  it("replaces the host and nothing else", () => {
    const site =
      'export const SITE_NAME = "Astroflare";\nexport const WORKERS_DEV_HOST = "astroflare.tmercer.workers.dev";\n';
    expect(setWorkersDevHost(site, "my-site.me.workers.dev")).toBe(
      'export const SITE_NAME = "Astroflare";\nexport const WORKERS_DEV_HOST = "my-site.me.workers.dev";\n',
    );
  });

  it("sets the template's own src/site.ts", () => {
    const site = readFileSync(new URL("../src/site.ts", import.meta.url), "utf-8");
    expect(setWorkersDevHost(site, "my-site.me.workers.dev")).toContain(
      'WORKERS_DEV_HOST = "my-site.me.workers.dev";',
    );
  });

  it("throws when the file doesn't declare it", () => {
    expect(() => setWorkersDevHost("export const SITE_NAME = 'x';\n", "a.b.workers.dev")).toThrow();
  });
});

describe("setSiteUrl", () => {
  it("replaces the site URL and nothing else", () => {
    const config =
      "export default defineConfig({\n  site: 'https://astroflare.tylermercer.net',\n  env: {},\n});\n";
    expect(setSiteUrl(config, "https://my-site.me.workers.dev")).toBe(
      "export default defineConfig({\n  site: 'https://my-site.me.workers.dev',\n  env: {},\n});\n",
    );
  });

  it("keeps double quotes", () => {
    expect(setSiteUrl('  site: "https://a.example",\n', "https://b.example")).toBe(
      '  site: "https://b.example",\n',
    );
  });

  it("throws when the config has no site", () => {
    expect(() => setSiteUrl("export default defineConfig({});\n", "https://b.example")).toThrow(
      /site/,
    );
  });
});

describe("replaceThemeColor", () => {
  it("replaces the template's color in any case", () => {
    expect(replaceThemeColor(`fill="${TEMPLATE_THEME_COLOR}" "#cc5500"`, "#123ABC")).toBe(
      'fill="#123ABC" "#123ABC"',
    );
  });

  it("leaves other colors alone", () => {
    expect(replaceThemeColor('fill="#FFF"', "#123ABC")).toBe('fill="#FFF"');
  });
});

// These check the template itself. A site made from it no longer has upgrades/ (init.ts deleted
// it, with the other template-only files), so they're skipped there.
const root = new URL("../", import.meta.url);
const isTemplate = existsSync(new URL("upgrades", root));

describe.skipIf(!isTemplate)("template-only files", () => {
  const isTemplateOnly = (path: string) =>
    TEMPLATE_ONLY_PATHS.some((dir) => path === dir || path.startsWith(`${dir}/`));

  it("lists folders that exist", () => {
    for (const path of TEMPLATE_ONLY_PATHS)
      expect(existsSync(new URL(path, root)), path).toBe(true);
  });

  it("lists every file with template-only markers, so init.ts strips them all", () => {
    const tracked = execSync("git ls-files", { cwd: root, encoding: "utf-8" })
      .split("\n")
      .filter(Boolean);
    const marked = tracked.filter((path) => {
      if (isTemplateOnly(path) || !/\.(md|astro|ts|mjs|scss|html|jsonc)$/.test(path)) return false;
      const lines = readFileSync(new URL(path, root), "utf-8").split("\n");
      return lines.some(isTemplateOnlyStart);
    });
    expect(marked.sort()).toEqual([...TEMPLATE_MARKED_FILES].sort());
  });

  it("gives the template's Astro config a site that setSiteUrl can replace", () => {
    const config = readFileSync(new URL("astro.config.ts", root), "utf-8");
    expect(setSiteUrl(config, "https://my-site.me.workers.dev")).toMatch(
      /site: (['"])https:\/\/my-site\.me\.workers\.dev\1,/,
    );
  });

  it("strips the template's custom domain from wrangler.jsonc, leaving valid JSONC", () => {
    const wrangler = readFileSync(new URL("wrangler.jsonc", root), "utf-8");
    const stripped = stripTemplateOnly(wrangler);
    expect(wrangler).toContain("astroflare.tylermercer.net");
    expect(stripped).not.toContain("tylermercer.net");
    expect(stripped).not.toContain('"routes"');
    expect(stripped).not.toContain('"workers_dev"');
    // Drop comment lines and trailing commas, which JSONC allows, then parse what's left as JSON.
    const json = stripped
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n")
      .replace(/,(\s*[}\]])/g, "$1");
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it("strips the recipes link, the template's license and its author credit from the layout", () => {
    const layout = readFileSync(new URL("src/layouts/Base.astro", root), "utf-8");
    const stripped = stripTemplateOnly(layout);
    for (const text of ["/recipes/", "MIT License", "tylermercer.net"]) {
      expect(layout).toContain(text);
      expect(stripped).not.toContain(text);
    }
    expect(stripped).toContain("Built with");
  });
});
