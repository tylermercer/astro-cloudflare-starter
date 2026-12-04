/**
 * Prompts a person can copy into their coding agent to apply recipes, one for each kind of site.
 * Shown on the home page and on each recipe's page. Template only: init.ts deletes this folder.
 */
import { TEMPLATE_REPO_URL } from '../../../scripts/initSteps';

export interface RecipePrompt {
  /** Which site it's for, as the expando's label. */
  label: string;
  text: string;
}

/** The recipe a prompt names; without one, the prompt has a placeholder to fill in. */
export interface PromptRecipe {
  id: string;
  title: string;
}

const README = 'upgrades/README.md';

/**
 * The four prompts: a site made from Astroflare that's tracking its recipes, brought up to date or
 * given one recipe; one made before recipes existed, brought up to date; and any other Astro site
 * given one recipe.
 */
export function recipePrompts(recipe?: PromptRecipe): RecipePrompt[] {
  const named = recipe ? `recipe ${recipe.id} ("${recipe.title}")` : 'recipe [NUMBER OR NAME]';
  return [
    {
      label: 'Update a site made from Astroflare',
      text:
        `This site was made from Astroflare (${TEMPLATE_REPO_URL}), and astroflare.json records the upgrade recipes it has. ` +
        `Bring it up to date by following "Upgrading a site" in the template's ${README}. ` +
        `Before changing anything, list the recipes it doesn't have yet and which you'd apply, and wait for me to confirm.`,
    },
    {
      label: 'Add one recipe to a site made from Astroflare',
      text:
        `This site was made from Astroflare (${TEMPLATE_REPO_URL}), and astroflare.json records the upgrade recipes it has. ` +
        `Apply ${named} from the template's upgrades folder, following "Applying one recipe" in its ${README}, and record it in astroflare.json.`,
    },
    {
      label: 'Update a site made before Astroflare had recipes',
      text:
        `This site was made from an older version of Astroflare (${TEMPLATE_REPO_URL}), before it had upgrade recipes, so it has no astroflare.json. ` +
        `Bring it up to date by following "Upgrading a site" in the template's ${README}. ` +
        `Start by checking which recipes the site already has and creating astroflare.json, then show me the results and the recipes you'd apply, and wait for me to confirm.`,
    },
    {
      label: 'Add one recipe to any other Astro site',
      text:
        `Add a feature from Astroflare (${TEMPLATE_REPO_URL}), a starter for Astro sites on Cloudflare Workers, to this site, which wasn't made from it. ` +
        `Apply ${named} from the template's upgrades folder, following "Applying one recipe" in its ${README}, and use this site's own conventions wherever the recipe names the template's.`,
    },
  ];
}
