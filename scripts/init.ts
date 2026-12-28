import { $ } from "bun";
import { writeFileSync, readFileSync, readdirSync } from "node:fs";
import {
  removeRepoGuard,
  openCommand,
  replaceThemeColor,
  setSiteUrl,
  setWorkersDevHost,
  workersDevHost,
  workersDevUrl,
  workerTokenSteps,
  CF_ACCOUNT_TOKENS_URL,
  TEMPLATE_REPO_URL,
} from "./initSteps";
import { cleanUpTemplate } from "./templateCleanup";

const TEMPLATE_NAME = "astroflare";
const TEMPLATE_SUBDOMAIN = "tmercer";

async function checkDependencies() {
  try {
    await $`pnpm --version`.quiet();
  } catch (e) {
    throw new Error(
      "pnpm is not installed. Please install it with 'npm install -g pnpm' or visit https://pnpm.io/installation",
    );
  }

  try {
    await $`gh --version`.quiet();
    await $`gh auth status`.quiet();
  } catch (e) {
    throw new Error(
      "GitHub CLI (gh) is not installed or not authenticated. Please run 'brew install gh' and 'gh auth login'.",
    );
  }
}

async function main() {
  console.log("\n🚀 Starting Astroflare Project Setup...\n");

  await checkDependencies();

  console.log(`\x1b[34m[0/6]\x1b[0m Checking out the lib submodule and installing dependencies...`);
  await $`git submodule update --init --recursive`;
  await $`pnpm install`;

  // 1. Get Repo Info for the Failure Link
  const repoPath = (await $`gh repo view --json nameWithOwner -q .nameWithOwner`.text()).trim();
  const actionsUrl = `https://github.com/${repoPath}/actions/runs/2`;

  // 2. Project Customization
  const newProjectName = prompt("Enter your new project name (kebab-case):");
  if (!newProjectName) throw new Error("Project name is required.");

  const siteName = prompt("Enter your site's display name (e.g. My Recipes):");
  if (!siteName) throw new Error("Site name is required.");

  const siteDescription = prompt(
    "Describe the site in one sentence (for search results and link previews):",
  );
  if (!siteDescription) throw new Error("Site description is required.");

  const cfSubdomain = prompt("Enter your Cloudflare Workers subdomain:", "tmercer");
  if (!cfSubdomain) throw new Error("Cloudflare subdomain is required.");

  const themeColor = prompt(
    "Enter a theme color Hex code (e.g. #CC5500, you can change this later):",
    "#CC5500",
  );
  if (!themeColor) throw new Error("Theme color is required.");

  const deployUrl = workersDevUrl(newProjectName, cfSubdomain);

  console.log(`\x1b[34m[1/6]\x1b[0m Customizing project...`);

  const workflows = readdirSync("./.github/workflows")
    .filter((name) => name.endsWith(".yml"))
    .map((name) => `./.github/workflows/${name}`);
  const filesToUpdate = ["./wrangler.jsonc", ...workflows, "./package.json", "./astro.config.ts"];

  for (const path of filesToUpdate) {
    try {
      let content = readFileSync(path, "utf-8");
      content = content.replaceAll(TEMPLATE_NAME, newProjectName);
      content = content.replaceAll(TEMPLATE_SUBDOMAIN, cfSubdomain);
      if (workflows.includes(path)) {
        content = removeRepoGuard(content);
      }
      // The template's site is on its own custom domain; a new site starts on workers.dev.
      if (path === "./astro.config.ts") {
        content = setSiteUrl(content, deployUrl);
      }
      writeFileSync(path, content);
    } catch (e) {
      console.warn(`Could not update ${path}, skipping...`);
    }
  }

  // Update the display name, and the workers.dev host that sign-in links may point at
  try {
    const sitePath = "./src/site.ts";
    const siteContent = readFileSync(sitePath, "utf-8");
    writeFileSync(
      sitePath,
      setWorkersDevHost(
        siteContent
          .replace(/SITE_NAME = ".*";/, `SITE_NAME = ${JSON.stringify(siteName)};`)
          .replace(
            /SITE_DESCRIPTION = ".*";/,
            `SITE_DESCRIPTION = ${JSON.stringify(siteDescription)};`,
          ),
        workersDevHost(newProjectName, cfSubdomain),
      ),
    );
  } catch (e) {
    console.warn(
      `Could not update the site name, description and workers.dev host in src/site.ts, skipping...`,
    );
  }

  // Update theme color
  try {
    const themePath = "./src/styles/theme.scss";
    const themeContent = readFileSync(themePath, "utf-8");
    writeFileSync(
      themePath,
      themeContent.replace(/\$themeColor:\s*#[0-9a-fA-F]{3,6};/, `$themeColor: ${themeColor};`),
    );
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
    console.warn(
      `Could not recolor the icons; change the color in public/favicon.svg and run pnpm generate-pwa-assets.`,
    );
  }

  // Remove what only matters while maintaining the template, and record which upgrade recipes
  // the new site has. The template's CI runs the same cleanup to check the result builds.
  try {
    cleanUpTemplate();
  } catch (e) {
    console.warn(
      `Could not remove the template's own files and instructions: ${e instanceof Error ? e.message : e}`,
    );
  }

  // The values above can make a line long enough to wrap, and CI checks formatting.
  try {
    await $`pnpm fmt`.quiet();
  } catch (e) {
    console.warn(`Could not format the project; run pnpm fmt before pushing, or CI will fail.`);
  }

  // 3. Create the Worker, so the deploy token can be scoped to it
  console.log(
    `\x1b[34m[2/6]\x1b[0m Building and deploying the Worker from here, so the deploy token can be scoped to it...`,
  );
  try {
    await $`pnpm exec wrangler whoami`.quiet();
  } catch {
    console.log(`      Log in to Cloudflare in the browser window that opens.`);
    await $`pnpm exec wrangler login`;
  }
  await $`pnpm build`;
  await $`pnpm exec varlock-wrangler deploy`;

  // 4. Cloudflare Credentials
  console.log(
    `\x1b[34m[3/6]\x1b[0m Please create a Cloudflare API token for deploying ${newProjectName}:`,
  );
  let stepNumber = 0;
  for (const step of workerTokenSteps(newProjectName)) {
    // Indented lines are notes on the step before them, not steps of their own.
    console.log(step.startsWith(" ") ? `      ${step}` : `      ${++stepNumber}. ${step}`);
  }

  if (prompt("Press Enter to open the Cloudflare Dashboard (or 's' to skip):") !== "s") {
    await $`${openCommand(process.platform)} ${CF_ACCOUNT_TOKENS_URL}`.quiet();
  }

  const cfToken = prompt("Paste your Cloudflare API Token:");
  const cfAccountId = prompt("Paste your Cloudflare Account ID:");

  if (!cfToken || !cfAccountId) throw new Error("Credentials are required.");

  // 5. Set Secrets & Push (Amend Initial Commit)
  console.log(`\x1b[34m[4/6]\x1b[0m Setting GitHub Secrets...`);
  await $`gh secret set CLOUDFLARE_API_TOKEN --body ${cfToken}`;
  await $`gh secret set CLOUDFLARE_ACCOUNT_ID --body ${cfAccountId}`;

  console.log(`\x1b[34m[5/6]\x1b[0m Committing changes and pushing...`);
  await $`git add .`;
  await $`git commit -m "Project setup via init.ts"`;
  await $`git push`;

  // 6. Polling with 5-minute Timeout
  console.log(`\x1b[34m[6/6]\x1b[0m Waiting for deployment at ${deployUrl}...`);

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
    await new Promise((r) => setTimeout(r, 5000));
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
  console.log(
    `Your site includes every Astroflare feature. To remove any you don't need, ask your`,
  );
  console.log(`coding agent, for example: "Remove the service worker and offline page."`);
  console.log(
    `To bring in features added to Astroflare later, ask it to follow upgrades/README.md`,
  );
  console.log(`in ${TEMPLATE_REPO_URL}\n`);
  console.log(
    `DESIGN.md describes the template's look. When you give the site its own, update it (or`,
  );
  console.log(`ask your coding agent to), so agents keep new pages consistent with it.\n`);
}

main().catch((err) => {
  console.error(`\n\x1b[31m[Error]\x1b[0m ${err.message}`);
  process.exit(1);
});
