// @vitest-environment node
// Checks that the upgrade recipes follow the rules in upgrades/README.md. `init.ts` deletes this
// folder, test included, when a site is made from the template.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isExcluded, parsePatch } from "./patches";

const dir = new URL("./", import.meta.url);
const files = readdirSync(dir).filter((name) => /^\d{4}-.*\.md$/.test(name)).sort();
const patches = readdirSync(dir).filter((name) => name.endsWith(".patch")).sort();

/** The terms a recipe's `assumes` may use, each explained in README.md's "What recipes assume". */
const ASSUMPTIONS = ["astro", "cloudflare-pages", "cloudflare-workers", "github-actions", "pnpm", "lib-submodule", "claude-code"];

const REQUIRED_SECTIONS = [
  "What and why",
  "Already has it?",
  "Reference files",
  "Steps",
  "Adapting it",
  "Check",
  "AGENTS.md",
];

interface Frontmatter {
  id: string;
  title: string;
  added: string;
  requires: string[];
  assumes: string[];
  "opt-in": string;
}

function parseFrontmatter(text: string): Partial<Frontmatter> {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match) return {};
  const fields: Record<string, string> = {};
  for (const line of (match[1] ?? "").split("\n")) {
    const colon = line.indexOf(":");
    if (colon > 0) fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  const list = (value: string | undefined) =>
    value === undefined
      ? undefined
      : value
          .replace(/^\[|\]$/g, "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
  return { ...fields, requires: list(fields.requires) ?? [], assumes: list(fields.assumes) } as Partial<Frontmatter>;
}

describe("upgrade recipes", () => {
  it("explains every assumption term in README.md", () => {
    const readme = readFileSync(new URL("README.md", dir), "utf-8");
    for (const term of ASSUMPTIONS) expect(readme).toContain(`| \`${term}\` |`);
  });

  // 0000 moves a site from Cloudflare Pages to Workers, which the rest assume, so it comes first.
  it("are numbered from 0000 with no gaps", () => {
    files.forEach((name, index) => {
      expect(name.slice(0, 4)).toBe(String(index).padStart(4, "0"));
    });
  });

  for (const name of files) {
    describe(name, () => {
      const text = readFileSync(new URL(name, dir), "utf-8");
      const fm = parseFrontmatter(text);
      const id = name.replace(/\.md$/, "");

      it("has frontmatter whose id matches the file name", () => {
        expect(fm.id).toBe(id);
        expect(id).toMatch(/^\d{4}-[a-z0-9-]+$/);
      });

      it("has a title, an added date and an opt-in flag", () => {
        expect(fm.title).toBeTruthy();
        expect(fm.added).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(["true", "false"]).toContain(fm["opt-in"]);
      });

      it("says what it assumes, using only known terms", () => {
        expect(fm.assumes).toBeDefined();
        for (const term of fm.assumes ?? []) expect(ASSUMPTIONS).toContain(term);
      });

      it("requires only earlier recipes that exist", () => {
        for (const required of fm.requires ?? []) {
          expect(files).toContain(`${required}.md`);
          expect(required < id).toBe(true);
        }
      });

      it("has every section, in order", () => {
        // Headings inside fenced code (such as an AGENTS.md section to add) don't count.
        const withoutCode = text.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, "");
        const headings = [...withoutCode.matchAll(/^## (.+)$/gm)].map((m) => (m[1] ?? "").trim());
        expect(headings).toEqual(REQUIRED_SECTIONS);
      });
    });
  }

  for (const name of patches) {
    describe(name, () => {
      const patchText = readFileSync(new URL(name, dir), "utf-8");
      const patchFiles = parsePatch(patchText);

      it("belongs to a recipe", () => {
        expect(files).toContain(name.replace(/\.patch$/, ".md"));
      });

      it("changes files, with the full hash of each version, for a three-way merge", () => {
        expect(patchFiles.length).toBeGreaterThan(0);
        for (const file of patchFiles) {
          for (const hash of [file.before, file.after]) {
            if (hash !== undefined) expect(hash).toMatch(/^[0-9a-f]{40,64}$/);
          }
        }
      });

      it("has no template-only blocks, which init.ts removes from sites", () => {
        expect(patchText).not.toMatch(/^[ +-]\s*(<!-- template-only:(start|end) -->|\/\/ template-only:(start|end))\s*$/m);
      });

      it("leaves out the paths patches leave out", () => {
        for (const file of patchFiles) {
          expect(isExcluded(file.oldPath), file.oldPath).toBe(false);
          expect(isExcluded(file.newPath), file.newPath).toBe(false);
        }
      });
    });
  }
});
