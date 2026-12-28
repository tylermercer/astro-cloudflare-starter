import { describe, expect, it } from "vitest";
import {
  linkRecipeHtml,
  loadRecipes,
  recipeMeta,
  recipePatchUrl,
  recipeSourceUrl,
} from "./_recipes";

const ids = new Set(["0008-environment-helpers", "0017-page-metadata"]);

describe("recipeMeta", () => {
  it("reads the frontmatter, with lists and a date", () => {
    expect(
      recipeMeta({
        id: "0019-structured-data",
        title: "Add structured data",
        added: new Date("2026-12-03T00:00:00Z"),
        requires: ["0017-page-metadata"],
        assumes: ["astro"],
        "opt-in": false,
      }),
    ).toEqual({
      id: "0019-structured-data",
      title: "Add structured data",
      added: "2026-12-03",
      requires: ["0017-page-metadata"],
      assumes: ["astro"],
      optIn: false,
    });
  });

  it("reads a date given as a timestamp string", () => {
    expect(recipeMeta({ id: "x", title: "X", added: "2026-12-03T00:00:00.000Z" }).added).toBe(
      "2026-12-03",
    );
  });

  it("treats empty or missing lists as empty", () => {
    expect(
      recipeMeta({ id: "x", title: "X", added: "2026-12-03", requires: [], "opt-in": true }),
    ).toMatchObject({
      requires: [],
      assumes: [],
      optIn: true,
    });
  });
});

describe("linkRecipeHtml", () => {
  it("links recipes named in code to their pages", () => {
    expect(linkRecipeHtml("<p>Needs <code>0017-page-metadata</code>.</p>", ids)).toBe(
      '<p>Needs <a href="/recipes/0017-page-metadata/"><code>0017-page-metadata</code></a>.</p>',
    );
  });

  it("leaves code that names no recipe alone", () => {
    expect(linkRecipeHtml("<code>0099-not-a-recipe</code> <code>src/site.ts</code>", ids)).toBe(
      "<code>0099-not-a-recipe</code> <code>src/site.ts</code>",
    );
  });

  it("points relative links at the recipe pages or the repository", () => {
    expect(linkRecipeHtml('<a href="0008-environment-helpers.md#steps">x</a>', ids)).toBe(
      '<a href="/recipes/0008-environment-helpers/#steps">x</a>',
    );
    expect(linkRecipeHtml('<a href="README.md#template-conventions">x</a>', ids)).toBe(
      '<a href="https://github.com/tylermercer/astro-cloudflare-starter/blob/main/upgrades/README.md#template-conventions">x</a>',
    );
  });

  it("leaves absolute links, site paths and anchors alone", () => {
    const html =
      '<a href="https://example.com/">a</a><a href="/recipes/">b</a><a href="#check">c</a><a href="mailto:x@example.com">d</a>';
    expect(linkRecipeHtml(html, ids)).toBe(html);
  });
});

describe("loadRecipes", () => {
  it("sorts recipes by number and links them", async () => {
    const module = (id: string, html: string) => ({
      frontmatter: {
        id,
        title: id,
        added: "2026-12-03",
        requires: [],
        assumes: [],
        "opt-in": false,
      },
      compiledContent: () => html,
    });
    const recipes = await loadRecipes({
      b: module("0017-page-metadata", "<code>0008-environment-helpers</code>"),
      a: module("0008-environment-helpers", ""),
    });
    expect(recipes.map((recipe) => recipe.id)).toEqual([
      "0008-environment-helpers",
      "0017-page-metadata",
    ]);
    expect(recipes[1]?.html).toContain('href="/recipes/0008-environment-helpers/"');
  });

  it("marks the recipes that have patches", async () => {
    const module = (id: string) => ({
      frontmatter: { id, title: id, added: "2026-12-03" },
      compiledContent: () => "",
    });
    const recipes = await loadRecipes(
      { a: module("0008-environment-helpers"), b: module("0017-page-metadata") },
      ["../../../upgrades/0017-page-metadata.patch"],
    );
    expect(recipes.map((recipe) => recipe.hasPatch)).toEqual([false, true]);
  });

  it("is empty without recipes", async () => {
    expect(await loadRecipes({})).toEqual([]);
  });
});

describe("recipePatchUrl", () => {
  it("points at the recipe's patch on GitHub", () => {
    expect(recipePatchUrl("0027-some-feature")).toBe(
      "https://github.com/tylermercer/astro-cloudflare-starter/blob/main/upgrades/0027-some-feature.patch",
    );
  });
});

describe("recipeSourceUrl", () => {
  it("points at the recipe's file on GitHub", () => {
    expect(recipeSourceUrl("0017-page-metadata")).toBe(
      "https://github.com/tylermercer/astro-cloudflare-starter/blob/main/upgrades/0017-page-metadata.md",
    );
  });
});
