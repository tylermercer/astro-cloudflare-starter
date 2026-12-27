import { spawnSync } from "node:child_process";

/** Runs git and returns its raw output, throwing if it fails. */
export function gitBuffer(args: string[], input?: string | Buffer): Buffer {
  const result = spawnSync("git", args, { input, maxBuffer: 1024 ** 3 });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`git ${args[0]} failed: ${result.stderr.toString().trim()}`);
  }
  return result.stdout;
}

export function git(args: string[], input?: string | Buffer): string {
  return gitBuffer(args, input).toString("utf8");
}

/** Like `git`, but `undefined` if the command fails. */
export function tryGit(args: string[]): string | undefined {
  const result = spawnSync("git", args);
  return result.status === 0 ? result.stdout.toString("utf8") : undefined;
}
