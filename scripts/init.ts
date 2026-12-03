import { $ } from "bun";
import { writeFileSync, readFileSync, readdirSync, rmSync, mkdirSync } from "node:fs";
import {
  appendAstroflareSection,
  removeRepoGuard,
  createManifest,
  openCommand,
  recipeIds,
  replaceThemeColor,
  stripTemplateOnly,
  TEMPLATE_MARKED_FILES,
  TEMPLATE_ONLY_PATHS,
  TEMPLATE_REPO_URL,
} from "./initSteps";

const TEMPLATE_NAME = "astroflare";
const TEMPLATE_SUBDOMAIN = "tmercer";
const CF_TOKEN_URL = "https://dash.cloudflare.com/profile/api-tokens";

async function checkDependencies() {
  try {
    await $`pnpm --version`.quiet();
  } catch (e) {
    throw new Error("pnpm is not installed. Please install it with 'npm install -g pnpm' or visit https://pnpm.io/installation");
  }

  try {
    await $`gh --version`.quiet();
    await $`gh auth status`.quiet();
  } catch (e) {
    throw new Error("GitHub CLI (gh) is not installed or not authenticated. Please run 'brew install gh' and 'gh auth login'.");
  }
}

async function main() {
  console.log("\n🚀 Starting Astroflare Project Setup...\n");

  await checkDependencies();

  console.log(`\x1b[34m[0/5]\x1b[0m Installing dependencies...`);
  await $`pnpm install`;

  // 1. Get Repo Info for the Failure Link
  const repoPath = (await $`gh repo view --json nameWithOwner -q .nameWithOwner`.text()).trim();
  const actionsUrl = `https://github.com/${repoPath}/actions/runs/2`;

  // 2. Project Customization
  const newProjectName = prompt("Enter your new project name (kebab-case):");
  if (!newProjectName) throw new Error("Project name is required.");

  const siteName = prompt("Enter your site's display name (e.g. My Recipes):");
  if (!siteName) throw new Error("Site name is required.");

  const siteDescription = prompt("Describe the site in one sentence (for search results and link previews):");
  if (!siteDescription) throw new Error("Site description is required.");

  const cfSubdomain = prompt("Enter your Cloudflare Workers subdomain:", "tmercer");
  if (!cfSubdomain) throw new Error("Cloudflare subdomain is required.");

  const themeColor = prompt("Enter a theme color Hex code (e.g. #CC5500, you can change this later):", "#CC5500");
  if (!themeColor) throw new Error("Theme color is required.");

  console.log(`\x1b[34m[1/5]\x1b[0m Customizing project...`);
  
  const workflows = readdirSync("./.github/workflows")
    .filter((name) => name.endsWith(".yml"))
    .map((name) => `./.github/workflows/${name}`);
  const filesToUpdate = [
    "./wrangler.jsonc",
    ...workflows,
    "./package.json",
    "./astro.config.mjs"
  ];

  for (const path of filesToUpdate) {
    try {
      let content = readFileSync(path, "utf-8");
      content = content.replaceAll(TEMPLATE_NAME, newProjectName);
      content = content.replaceAll(TEMPLATE_SUBDOMAIN, cfSubdomain);
      if (workflows.includes(path)) {
        content = removeRepoGuard(content);
      }
      writeFileSync(path, content);
    } catch (e) {
      console.warn(`Could not update ${path}, skipping...`);
    }
  }

  // Update the display name
  try {
    const sitePath = "./src/site.ts";
    const siteContent = readFileSync(sitePath, "utf-8");
    writeFileSync(
      sitePath,
      siteContent
        .replace(/SITE_NAME = ".*";/, `SITE_NAME = ${JSON.stringify(siteName)};`)
        .replace(/SITE_DESCRIPTION = ".*";/, `SITE_DESCRIPTION = ${JSON.stringify(siteDescription)};`),
    );
  } catch (e) {
    console.warn(`Could not update the site name and description in src/site.ts, skipping...`);
  }

  // Update theme color
  try {
    const themePath = "./src/styles/theme.scss";
    const themeContent = readFileSync(themePath, "utf-8");
    writeFileSync(themePath, themeContent.replace(/\$themeColor:\s*#[0-9a-fA-F]{3,6};/, `$themeColor: ${themeColor};`));
  } catch (e) {
    console.warn(`Could not update theme color in src/styles/theme.scss, skipping...`);
  }

  // Color the favicon and the manifest to match, and generate the icons from the favicon.
  try {
    for (const path of ["./src/site.ts", "./public/favicon.svg"]) {
      writeFileSync(path, replaceThemeColor(readFileSync(path, "utf-8"), themeColor));
    }
    await $`pnpm generate-pwa-assets`.quiet();
  } catch (e) {
    console.warn(`Could not recolor the icons; change the color in public/favicon.svg and run pnpm generate-pwa-assets.`);
  }

  // Remove what only matters while maintaining the template, and record which upgrade recipes
  // the new site has (all of them, since it starts with every feature).
  try {
    const ids = recipeIds(readdirSync("./upgrades"));
    writeFileSync("./astroflare.json", JSON.stringify(createManifest(ids), null, 2) + "\n");

    for (const path of TEMPLATE_MARKED_FILES) {
      const stripped = stripTemplateOnly(readFileSync(path, "utf-8"));
      writeFileSync(path, path === "AGENTS.md" ? appendAstroflareSection(stripped) : stripped);
    }

    for (const path of TEMPLATE_ONLY_PATHS) {
      rmSync(path, { recursive: true, force: true });
    }
    // Sites keep a design-docs folder for their own designs.
    mkdirSync("./design-docs");
    writeFileSync("./design-docs/.gitkeep", "");
  } catch (e) {
    console.warn(`Could not remove the template's own files and instructions: ${e instanceof Error ? e.message : e}`);
  }

  // 3. Cloudflare Credentials
  console.log(`\x1b[34m[2/5]\x1b[0m Please create a Cloudflare API Token.`);
  console.log(`      Template: "Edit Cloudflare Workers"`);
  console.log(`      Suggested Name: "Deploy ${newProjectName}"`);
  
  if (prompt("Press Enter to open the Cloudflare Dashboard (or 's' to skip):") !== 's') {
    await $`${openCommand(process.platform)} ${CF_TOKEN_URL}`.quiet();
  }

  const cfToken = prompt("Paste your Cloudflare API Token:");
  const cfAccountId = prompt("Paste your Cloudflare Account ID:");

  if (!cfToken || !cfAccountId) throw new Error("Credentials are required.");

  // 4. Set Secrets & Push (Amend Initial Commit)
  console.log(`\x1b[34m[3/5]\x1b[0m Setting GitHub Secrets...`);
  await $`gh secret set CLOUDFLARE_API_TOKEN --body ${cfToken}`;
  await $`gh secret set CLOUDFLARE_ACCOUNT_ID --body ${cfAccountId}`;

  console.log(`\x1b[34m[4/5]\x1b[0m Committing changes and pushing...`);
  await $`git add .`;
  await $`git commit -m "Project setup via init.ts"`;
  await $`git push`;

  // 5. Polling with 5-minute Timeout
  const deployUrl = `https://${newProjectName}.${cfSubdomain}.workers.dev`;
  console.log(`\x1b[34m[5/5]\x1b[0m Waiting for deployment at ${deployUrl}...`);

  const startTime = Date.now();
  const timeout = 5 * 60 * 1000; 
  let isLive = false;

  while (Date.now() - startTime < timeout) {
    process.stdout.write(".");
    try {
      // Using a no-cache fetch to ensure we see the live site immediately
      const res = await fetch(deployUrl, { cache: "no-store" });
      if (res.status === 200) {
        isLive = true;
        break;
      }
    } catch (e) {
      // Worker not live or DNS not propagated
    }
    await new Promise(r => setTimeout(r, 5000));
  }

  console.log("\n");

  if (isLive) {
    console.log(`\x1b[32m[Success]\x1b[0m Setup Complete!`);
    console.log(`🎉 Your project is live at: \x1b[4m${deployUrl}\x1b[0m\n`);
    printNextSteps();
  } else {
    console.log(`\x1b[31m[Timeout]\x1b[0m Deployment is taking longer than expected.`);
    console.log(`Please check the build logs for \x1b[1mRun #2\x1b[0m here:`);
    console.log(`\x1b[34m${actionsUrl}\x1b[0m\n`);
    printNextSteps();
  }
}

function printNextSteps() {
  console.log(`Your site includes every Astroflare feature. To remove any you don't need, ask your`);
  console.log(`coding agent, for example: "Remove the service worker and offline page."`);
  console.log(`To bring in features added to Astroflare later, ask it to follow upgrades/README.md`);
  console.log(`in ${TEMPLATE_REPO_URL}\n`);
  console.log(`DESIGN.md describes the template's look. When you give the site its own, update it (or`);
  console.log(`ask your coding agent to), so agents keep new pages consistent with it.\n`);
}

main().catch((err) => {
  console.error(`\n\x1b[31m[Error]\x1b[0m ${err.message}`);
  process.exit(1);
});
