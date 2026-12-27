import { defineConfig } from "oxfmt";

export default defineConfig({
  ignorePatterns: [
    "dist/**",
    "lib/**",
    // Agent skills and settings, mostly copied from elsewhere.
    ".agents/**",
    ".claude/**",
    // Written by `pnpm db:generate`.
    "migrations/**",
    "upgrades/*.patch",
  ],
});
