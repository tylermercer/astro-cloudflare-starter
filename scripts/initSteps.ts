/**
 * The file changes `init.ts` makes when a new site is created from the template, kept apart from
 * its prompts and shell commands so they can be unit tested.
 */

export const TEMPLATE_REPO_URL = "https://github.com/tylermercer/astro-cloudflare-starter";

/**
 * Folders and files that only matter while maintaining the template: the upgrade recipes, the template's
 * design docs, and the site's pages that list the recipes. `init.ts` deletes them.
 */
export const TEMPLATE_ONLY_PATHS = [
  "upgrades",
  "design-docs",
  "src/pages/recipes",
  // CI that checks this cleanup leaves a site that builds.
  ".github/workflows/template-cleanup.yml",
  "scripts/check-template-cleanup.ts",
  // CI that checks the patches recipes come with.
  ".github/workflows/recipe-patches.yml",
  // The agent that reviews recipes before they merge.
  ".claude/agents/recipe-reviewer.md",
  // It names the template's own commits, which a new site's history doesn't have.
  ".git-blame-ignore-revs",
];

/** Files with `template-only` blocks, which `init.ts` strips with `stripTemplateOnly`. */
export const TEMPLATE_MARKED_FILES = [
  "AGENTS.md",
  "src/layouts/Base.astro",
  "src/pages/index.astro",
  // The template's own custom domain.
  "wrangler.jsonc",
];

const START_MARKER = "<!-- template-only:start -->";
const END_MARKER = "<!-- template-only:end -->";
/** The same markers as line comments, for code such as an Astro file's frontmatter. */
const START_MARKERS = [START_MARKER, "// template-only:start"];
const END_MARKERS = [END_MARKER, "// template-only:end"];

/** Whether a line is a template-only start marker, in either form. */
export function isTemplateOnlyStart(line: string): boolean {
  return START_MARKERS.includes(line.trim());
}

/**
 * Removes every block between a `<!-- template-only:start -->` line and a
 * `<!-- template-only:end -->` line (or between `// template-only:start` and `// template-only:end`, in
 * code), markers included, along with the blank lines right after each
 * block, so that text which only matters while maintaining the template doesn't end up in a site
 * made from it. A marker counts only when it's alone on its line, so text can mention the markers.
 *
 * Throws if the markers aren't paired, rather than guessing what to remove.
 */
export function stripTemplateOnly(text: string): string {
  const kept: string[] = [];
  let inBlock = false;
  let skipBlankLines = false;

  const endsWithNewline = text.endsWith("\n");
  const lines = (endsWithNewline ? text.slice(0, -1) : text).split("\n");

  for (const line of lines) {
    const trimmed = line.trim();
    if (START_MARKERS.includes(trimmed)) {
      if (inBlock) throw new Error(`Found ${START_MARKER} inside another template-only block.`);
      inBlock = true;
    } else if (END_MARKERS.includes(trimmed)) {
      if (!inBlock) throw new Error(`Found ${END_MARKER} without a ${START_MARKER} before it.`);
      inBlock = false;
      skipBlankLines = true;
    } else if (!inBlock) {
      if (skipBlankLines && trimmed === "") continue;
      skipBlankLines = false;
      kept.push(line);
    }
  }

  if (inBlock) throw new Error(`Found ${START_MARKER} without a ${END_MARKER} after it.`);
  return kept.join("\n") + (endsWithNewline ? "\n" : "");
}

/** Where to create an account API token in the Cloudflare dashboard. */
export const CF_ACCOUNT_TOKENS_URL = "https://dash.cloudflare.com/?to=/:account/api-tokens";

/**
 * The steps for creating the deploy token, scoped to the one Worker `init.ts` has just deployed, so
 * a leaked CI secret can't touch the account's other Workers.
 */
export function workerTokenSteps(workerName: string): string[] {
  return [
    `Open ${CF_ACCOUNT_TOKENS_URL} and click "Create Token".`,
    `Choose the "Edit Cloudflare Workers" template, and name the token "Deploy ${workerName}".`,
    `Where it says "Entire <email>'s Account", change the drop-down to "Specified Workers", and pick "${workerName}" in the field beside it.`,
    `  (On a phone, if the page won't scroll, click the X beside "Edit Policy" and click the policy again.)`,
    `Under the "Individual Workers" permission group, check "Editor".`,
    `Click "Review Token", then "Create Token", and copy the token.`,
  ];
}

/** The recipe ids (`0001-some-slug`) among the file names in `upgrades/`, in number order. */
export function recipeIds(fileNames: string[]): string[] {
  return fileNames
    .filter((name) => /^\d{4}-[a-z0-9-]+\.md$/.test(name))
    .map((name) => name.replace(/\.md$/, ""))
    .sort();
}

/** What a site records about one recipe: see "Read or create the site's `astroflare.json`" in upgrades/README.md. */
export type RecipeStatus = "applied" | "applied-differently" | "declined";

export interface AstroflareManifest {
  template: string;
  /**
   * Each recipe the site has or declined. An older entry is just its status, which means revision 1;
   * newer ones record the revision of the recipe the site has, which a declined recipe leaves out.
   */
  recipes: Record<string, RecipeStatus | { status: RecipeStatus; revision?: number }>;
}

/** A recipe's `revision` from its frontmatter: 1 when it has none, as a recipe that was never revised. */
export function recipeRevision(markdown: string): number {
  const frontmatter = /^---\n([\s\S]*?)\n---\n/.exec(markdown)?.[1] ?? "";
  const value = /^revision:\s*(\S+)\s*$/m.exec(frontmatter)?.[1];
  if (value === undefined) return 1;
  const revision = Number(value);
  if (!Number.isInteger(revision) || revision < 1)
    throw new Error(`A recipe's revision must be a whole number from 1 up, not "${value}".`);
  return revision;
}

/**
 * The `astroflare.json` for a new site: it starts with every feature in the template, so every
 * recipe is applied, at its current revision.
 */
export function createManifest(recipes: { id: string; revision: number }[]): AstroflareManifest {
  return {
    template: TEMPLATE_REPO_URL,
    recipes: Object.fromEntries(
      recipes.map(({ id, revision }) => [id, { status: "applied" as const, revision }]),
    ),
  };
}

/** The section `init.ts` adds to a new site's AGENTS.md, saying where the site came from. */
export const ASTROFLARE_AGENTS_SECTION = `## Astroflare

This site was made from the [Astroflare](${TEMPLATE_REPO_URL}) template. \`astroflare.json\` records which of the template's upgrade recipes the site has.

- **To bring in features added to Astroflare since:** follow \`upgrades/README.md\` in the template repo.
- **To remove a feature that came from Astroflare:** follow "Removing a feature" in that same file, and mark the feature's recipe \`declined\` in \`astroflare.json\` so a later upgrade doesn't add it back.
`;

/** Appends the Astroflare section to AGENTS.md, separated by one blank line. */
export function appendAstroflareSection(agentsMd: string): string {
  return `${agentsMd.trimEnd()}\n\n${ASTROFLARE_AGENTS_SECTION}`;
}

/**
 * Removes the `if: github.repository == 'tylermercer/astro-cloudflare-starter'` line that stops a
 * workflow from running in a new repo before `init.ts` has set it up.
 */
export function removeRepoGuard(workflow: string): string {
  return workflow.replace(
    /\n[ \t]*if: github\.repository == 'tylermercer\/astro-cloudflare-starter' # prevents failure before init; removed via init\.ts/g,
    "",
  );
}

/** A Worker's workers.dev host: `<project>.<subdomain>.workers.dev`. */
export function workersDevHost(projectName: string, subdomain: string): string {
  return `${projectName}.${subdomain}.workers.dev`;
}

/** A new site's address before it has a custom domain: `https://<project>.<subdomain>.workers.dev`. */
export function workersDevUrl(projectName: string, subdomain: string): string {
  return `https://${workersDevHost(projectName, subdomain)}`;
}

/**
 * Sets `WORKERS_DEV_HOST` in src/site.ts, which sign-in links are allowed to point at (with the
 * site's PR previews beside it). Throws if the file doesn't declare it.
 */
export function setWorkersDevHost(siteTs: string, host: string): string {
  const pattern = /^export const WORKERS_DEV_HOST = ".*";$/m;
  if (!pattern.test(siteTs)) throw new Error("Found no WORKERS_DEV_HOST in src/site.ts.");
  return siteTs.replace(pattern, () => `export const WORKERS_DEV_HOST = ${JSON.stringify(host)};`);
}

/**
 * Sets the `site` URL in the Astro config, replacing the template's own (its custom domain), so a
 * new site's canonical and Open Graph URLs name the site. Throws if the config has no `site`.
 */
export function setSiteUrl(astroConfig: string, url: string): string {
  const pattern = /^(\s*site:\s*)(['"]).*?\2,/m;
  if (!pattern.test(astroConfig)) throw new Error("Found no `site:` line in the Astro config.");
  return astroConfig.replace(
    pattern,
    (_, prefix: string, quote: string) => `${prefix}${quote}${url}${quote},`,
  );
}

/** The command that opens a URL in the default browser on this platform. */
export function openCommand(platform: NodeJS.Platform): string[] {
  if (platform === "darwin") return ["open"];
  if (platform === "win32") return ["cmd", "/c", "start", ""];
  return ["xdg-open"];
}

/** The theme color the template ships with, in `src/site.ts` and `public/favicon.svg`. */
export const TEMPLATE_THEME_COLOR = "#CC5500";

/** Replaces every use of the template's theme color (in any letter case) with `color`. */
export function replaceThemeColor(text: string, color: string): string {
  return text.replace(new RegExp(TEMPLATE_THEME_COLOR, "gi"), color);
}
