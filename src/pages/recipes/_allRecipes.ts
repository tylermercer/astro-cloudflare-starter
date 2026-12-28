import { loadRecipes, type RecipeModule } from "./_recipes";

// Kept apart from _recipes.ts so its tests don't import the Markdown files. If upgrades/ is gone,
// the glob matches nothing: the index is empty and no recipe pages are built.
const modules = import.meta.glob<RecipeModule>("../../../upgrades/[0-9][0-9][0-9][0-9]-*.md", {
  eager: true,
});
// Only the paths are used, to tell which recipes have patches; the patches aren't loaded.
const patches = import.meta.glob("../../../upgrades/[0-9][0-9][0-9][0-9]-*.patch", {
  query: "?url",
  import: "default",
});

/** Every recipe in upgrades/, in number order, rendered. */
export const allRecipes = () => loadRecipes(modules, Object.keys(patches));
