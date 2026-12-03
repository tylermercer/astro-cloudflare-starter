// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  appendAstroflareSection,
  createManifest,
  openCommand,
  recipeIds,
  removeRepoGuard,
  replaceThemeColor,
  stripTemplateOnly,
  TEMPLATE_REPO_URL,
  TEMPLATE_THEME_COLOR,
} from "./initSteps";

describe("stripTemplateOnly", () => {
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
    expect(stripTemplateOnly("a\n<!-- template-only:start -->\nx\n<!-- template-only:end -->\n")).toBe("a\n");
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
    const text = ["<!-- template-only:start -->", "<!-- template-only:start -->", "<!-- template-only:end -->", "<!-- template-only:end -->"].join("\n");
    expect(() => stripTemplateOnly(text)).toThrow(/inside another/);
  });
});

describe("recipeIds", () => {
  it("keeps only recipe files, in number order, without the extension", () => {
    expect(recipeIds(["README.md", "0002-b.md", "0001-a-b.md", "notes.txt", "12-short.md"])).toEqual([
      "0001-a-b",
      "0002-b",
    ]);
  });

  it("returns nothing for an empty folder", () => {
    expect(recipeIds([])).toEqual([]);
  });
});

describe("createManifest", () => {
  it("marks every recipe applied", () => {
    expect(createManifest(["0001-a", "0002-b"])).toEqual({
      template: TEMPLATE_REPO_URL,
      recipes: { "0001-a": "applied", "0002-b": "applied" },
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

describe("replaceThemeColor", () => {
  it("replaces the template's color in any case", () => {
    expect(replaceThemeColor(`fill="${TEMPLATE_THEME_COLOR}" "#cc5500"`, "#123ABC")).toBe('fill="#123ABC" "#123ABC"');
  });

  it("leaves other colors alone", () => {
    expect(replaceThemeColor('fill="#FFF"', "#123ABC")).toBe('fill="#FFF"');
  });
});
