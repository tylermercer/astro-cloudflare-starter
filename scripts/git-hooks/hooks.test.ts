// @vitest-environment node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");

// Only the test's own git settings apply, not the machine's or a calling hook's.
const env = { ...process.env };
for (const key of Object.keys(env)) {
  if (key.startsWith("GIT_") || key === "CI") delete env[key];
}
Object.assign(env, {
  GIT_CONFIG_GLOBAL: os.devNull,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
});

let dir: string;

function run(cwd: string, command: string, ...args: string[]): string {
  const { status, stdout, stderr } = spawnSync(command, args, { cwd, env, encoding: "utf8" });
  if (status !== 0) throw new Error(`${command} ${args.join(" ")} failed:\n${stdout}${stderr}`);
  return stdout;
}

function write(repo: string, file: string, content: string) {
  fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  fs.writeFileSync(path.join(repo, file), content);
}

function commit(repo: string, file: string, content: string) {
  write(repo, file, content);
  run(repo, "git", "add", "--", file);
  run(repo, "git", "commit", "-qm", `Change ${file}`);
}

const committed = (repo: string, file: string) => run(repo, "git", "show", `HEAD:${file}`);

/** Turns on the hooks, as `pnpm install` does. */
function install(repo: string) {
  fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(repo, "node_modules"));
  return run(repo, "node", "scripts/git-hooks/install.ts");
}

describe("git hooks", { timeout: 30_000 }, () => {
  let repo: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "git-hooks-"));
    repo = path.join(dir, "repo");
    fs.mkdirSync(repo);
    run(repo, "git", "init", "-q", "-b", "main");
    for (const file of [".githooks", "scripts/git-hooks"]) {
      fs.cpSync(path.join(ROOT, file), path.join(repo, file), { recursive: true });
    }
    // Not the project's own config, so its style and ignored paths don't matter here.
    write(repo, "oxfmt.config.ts", 'export default { ignorePatterns: ["migrations/**"] };\n');
    write(repo, ".gitignore", "node_modules\n");
    write(repo, "package.json", '{ "type": "module" }\n');
    run(repo, "git", "add", "-A");
    run(repo, "git", "commit", "-qm", "Start");
    install(repo);
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("formats a staged file and leaves nothing changed", () => {
    commit(repo, "a.ts", "const a  =  1\n");
    expect(committed(repo, "a.ts")).toBe("const a = 1;\n");
    expect(run(repo, "git", "status", "--porcelain")).toBe("");
  });

  it("leaves ignored files alone, staged whole or in part", () => {
    commit(repo, "migrations/a.json", "{   }\n");
    expect(committed(repo, "migrations/a.json")).toBe("{   }\n");
    write(repo, "migrations/a.json", '{   "a":1}\n');
    run(repo, "git", "add", "migrations/a.json");
    write(repo, "migrations/a.json", '{   "a":2}\n');
    run(repo, "git", "commit", "-qm", "Partly staged");
    expect(committed(repo, "migrations/a.json")).toBe('{   "a":1}\n');
  });

  it("formats only the staged part of a partly staged file", () => {
    commit(repo, "a.md", "One\n");
    write(repo, "a.md", " One staged \n");
    run(repo, "git", "add", "a.md");
    write(repo, "a.md", " One staged \n\n Not staged \n");
    run(repo, "git", "commit", "-qm", "Partly staged");
    expect(committed(repo, "a.md")).toBe("One staged\n");
    expect(fs.readFileSync(path.join(repo, "a.md"), "utf8")).toBe(" One staged \n\n Not staged \n");
  });

  it("handles deletions, unsupported files and glob characters in names", () => {
    commit(repo, "old.md", "Old\n");
    run(repo, "git", "rm", "-q", "old.md");
    write(repo, "[slug].ts", "const a  =  1\n");
    write(repo, "s.ts", "const b  =  1\n");
    write(repo, "notes.xyz", "  as is  \n");
    run(repo, "git", "add", "--", ":(literal)[slug].ts", "notes.xyz");
    run(repo, "git", "commit", "-qm", "Mixed");
    expect(committed(repo, "[slug].ts")).toBe("const a = 1;\n");
    expect(committed(repo, "notes.xyz")).toBe("  as is  \n");
    expect(fs.readFileSync(path.join(repo, "s.ts"), "utf8")).toBe("const b  =  1\n");
  });

  it("stops a commit it can't format", () => {
    expect(() => commit(repo, "broken.ts", "const = {\n")).toThrow("couldn't format");
  });

  it("does nothing in CI", () => {
    const clone = path.join(dir, "clone");
    run(dir, "git", "clone", "-q", repo, clone);
    const options = { cwd: clone, env: { ...env, CI: "1" }, encoding: "utf8" } as const;
    const { status, stdout } = spawnSync("node", ["scripts/git-hooks/install.ts"], options);
    expect([status, stdout]).toEqual([0, ""]);
    expect(fs.readFileSync(path.join(clone, ".git/config"), "utf8")).not.toContain("hooksPath");
  });

  it("says which old hooks it replaces", () => {
    const clone = path.join(dir, "clone");
    run(dir, "git", "clone", "-q", repo, clone);
    fs.writeFileSync(path.join(clone, ".git/hooks/post-commit"), "#!/bin/sh\n");
    expect(install(clone)).toContain("no longer run: post-commit");
  });
});
