/**
 * The template's upgrade recipes (upgrades/*.md), for the pages in this folder. This folder only
 * exists in the template: `init.ts` deletes it, with upgrades/, when a site is made from it.
 */
import { TEMPLATE_REPO_URL } from "../../../scripts/initSteps";

export interface RecipeMeta {
  id: string;
  title: string;
  added: string;
  requires: string[];
  assumes: string[];
  /** Applied only when the person asks for it (`opt-in: true`). */
  optIn: boolean;
}

/** The parts of an imported Markdown module the pages use. */
export interface RecipeModule {
  frontmatter: Record<string, unknown>;
  compiledContent: () => string | Promise<string>;
}

export interface Recipe extends RecipeMeta {
  /** The recipe rendered to HTML, with links to other recipes and to the template's files. */
  html: string;
  /** Whether it comes with a patch (`upgrades/<id>.patch`). */
  hasPatch: boolean;
}

/**
 * The `YYYY-MM-DD` of a frontmatter date. YAML reads an unquoted date as a Date, which may arrive
 * as a Date, an ISO timestamp string or a plain date string depending on how the Markdown was
 * loaded.
 */
function dateOnly(value: unknown): string {
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /^\d{4}-\d{2}-\d{2}/.exec(text)?.[0] ?? text;
}

const toList = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

export function recipeMeta(frontmatter: Record<string, unknown>): RecipeMeta {
  return {
    id: String(frontmatter.id),
    title: String(frontmatter.title),
    added: dateOnly(frontmatter.added),
    requires: toList(frontmatter.requires),
    assumes: toList(frontmatter.assumes),
    optIn: frontmatter["opt-in"] === true,
  };
}

/** The recipe's number, such as "0017". */
export const recipeNumber = (id: string) => id.slice(0, 4);

/** The recipe's file in the template's repository. */
export const recipeSourceUrl = (id: string) => `${TEMPLATE_REPO_URL}/blob/main/upgrades/${id}.md`;

/** The recipe's patch in the template's repository. */
export const recipePatchUrl = (id: string) => `${TEMPLATE_REPO_URL}/blob/main/upgrades/${id}.patch`;

/**
 * Makes a rendered recipe's links work on the site: a recipe named in code (`0017-page-metadata`)
 * links to its page, and relative links (to README.md or other files in upgrades/) go to the file
 * in the template's repository, since only the recipes themselves have pages.
 */
export function linkRecipeHtml(html: string, ids: ReadonlySet<string>): string {
  return html
    .replace(/<code>(\d{4}-[a-z0-9-]+)<\/code>/g, (match, id: string) =>
      ids.has(id) ? `<a href="/recipes/${id}/">${match}</a>` : match,
    )
    .replace(/href="(?![a-z][a-z0-9+.-]*:|#|\/)([^"]*)"/g, (_match, href: string) => {
      const [path = "", hash] = href.split("#");
      const id = path.replace(/^\.\//, "").replace(/\.md$/, "");
      if (ids.has(id)) return `href="/recipes/${id}/${hash ? `#${hash}` : ""}"`;
      return `href="${TEMPLATE_REPO_URL}/blob/main/upgrades/${href.replace(/^\.\//, "")}"`;
    });
}

/**
 * Every recipe, in number order. `patchPaths` are the paths of the patches in upgrades/, such as
 * `../../../upgrades/0027-some-feature.patch`.
 */
export async function loadRecipes(
  modules: Record<string, RecipeModule>,
  patchPaths: string[] = [],
): Promise<Recipe[]> {
  const patchIds = new Set(
    patchPaths.map((path) => path.replace(/^.*\//, "").replace(/\.patch$/, "")),
  );
  const metas = Object.values(modules).map((module) => ({
    module,
    meta: recipeMeta(module.frontmatter),
  }));
  const ids = new Set(metas.map(({ meta }) => meta.id));
  const recipes = await Promise.all(
    metas.map(async ({ module, meta }) => ({
      ...meta,
      html: linkRecipeHtml(await module.compiledContent(), ids),
      hasPatch: patchIds.has(meta.id),
    })),
  );
  return recipes.sort((a, b) => a.id.localeCompare(b.id));
}
