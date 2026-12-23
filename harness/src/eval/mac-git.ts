import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface MacGit {
  /** The temp folder that holds the wrapper. */
  dir: string;
  /** The environment for the run, with the wrapper first on PATH. */
  env: Record<string, string | undefined>;
  remove: () => void;
}

/** Apple's `/usr/bin/git` only looks up the real git, and needs a cache file for that, which the sandbox refuses. */
const APPLE_SHIM = "/usr/bin/git";

const realGit = () => {
  const found = Bun.which("git");
  if (found !== APPLE_SHIM) return found;
  return Bun.spawnSync(["xcrun", "-f", "git"], { stdout: "pipe", stderr: "ignore" }).stdout.toString().trim() || null;
};

/**
 * A `git` that the shell sandbox of an Eval run can find on macOS.
 * The sandbox lets the real git run but not be read, so a PATH lookup, also the one git does for its own child processes, passes it by and ends at Apple's shim.
 * A script that starts the real git by its full path can be found. Other systems need none.
 */
export function macGit(platform: string = process.platform): MacGit | undefined {
  if (platform !== "darwin") return undefined;
  const real = realGit();
  if (!real) return undefined;
  const dir = mkdtempSync(join(tmpdir(), "harness-git-"));
  writeFileSync(join(dir, "git"), `#!/bin/sh\nexec '${real.replaceAll("'", "'\\''")}' "$@"\n`, { mode: 0o755 });
  return { dir, env: { ...process.env, PATH: `${dir}:${process.env.PATH ?? ""}` }, remove: () => rmSync(dir, { recursive: true, force: true }) };
}
