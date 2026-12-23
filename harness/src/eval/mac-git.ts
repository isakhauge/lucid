import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Env = Record<string, string | undefined>;

/** The folder of the staged plugin copy that holds the wrapper. */
export const GIT_DIR = "harness-bin";

/** Apple's `/usr/bin/git` only looks up the real git, and needs a cache file for that, which the sandbox refuses. */
const APPLE_SHIM = "/usr/bin/git";

const realGit = () => {
  const found = Bun.which("git");
  if (found !== APPLE_SHIM) return found;
  return Bun.spawnSync(["xcrun", "-f", "git"], { stdout: "pipe", stderr: "ignore" }).stdout.toString().trim() || null;
};

/**
 * The environment for an Eval run, with a `git` that its shell sandbox can find on macOS.
 * The sandbox lets the real git run but not be read, so a PATH lookup, also the one git does for its own child processes, passes it by and ends at Apple's shim.
 * A script that starts the real git by its full path can be found, but only where the sandbox may read: it hides the temp folder and the home folder, and shows the plugin under test.
 * So the script goes into the staged plugin copy, and is removed with it. Other systems need none.
 */
export function gitEnv(stagedRoot: string, platform: string = process.platform): Env {
  const real = platform === "darwin" ? realGit() : null;
  if (!real) return { ...process.env };
  const dir = join(stagedRoot, GIT_DIR);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "git"), `#!/bin/sh\nexec '${real.replaceAll("'", "'\\''")}' "$@"\n`, { mode: 0o755 });
  return { ...process.env, PATH: `${dir}:${process.env.PATH ?? ""}` };
}
