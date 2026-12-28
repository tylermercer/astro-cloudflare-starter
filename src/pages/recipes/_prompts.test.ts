import { describe, expect, it } from "vitest";
import { TEMPLATE_REPO_URL } from "../../../scripts/initSteps";
import { recipePrompts } from "./_prompts";

describe("recipePrompts", () => {
  it("gives one prompt for each kind of site, each naming the template and its README", () => {
    const prompts = recipePrompts();
    expect(prompts).toHaveLength(4);
    for (const { text } of prompts) {
      expect(text).toContain(TEMPLATE_REPO_URL);
      expect(text).toContain("upgrades/README.md");
    }
  });

  it("leaves a placeholder for the recipe without one", () => {
    const named = recipePrompts().filter(({ text }) => text.includes("[NUMBER OR NAME]"));
    expect(named).toHaveLength(2);
  });

  it("names the recipe's id and title when given one", () => {
    const prompts = recipePrompts({ id: "0017-page-metadata", title: "Page metadata" });
    expect(prompts.some(({ text }) => text.includes("[NUMBER OR NAME]"))).toBe(false);
    expect(
      prompts.filter(({ text }) => text.includes('recipe 0017-page-metadata ("Page metadata")')),
    ).toHaveLength(2);
  });
});
