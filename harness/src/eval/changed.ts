import { git } from "../release/plan";

/**
 * The skills with a changed file since the merge base with `base`, uncommitted changes to tracked files included.
 * A Shared File counts through its vendored copies. `evals/baseline.json` does not count, because it changes no behavior.
 */
export function changedSkills(repoRoot: string, base: string, skillsPrefix: string): string[] {
  const commit = git(repoRoot, "rev-parse", "--verify", "--quiet", "--end-of-options", `${base}^{commit}`);
  if (!commit.ok) throw new Error(`No such commit: ${base}`);
  const diff = git(repoRoot, "diff", "--name-only", "--no-renames", "--merge-base", commit.out, "--", skillsPrefix);
  if (!diff.ok) throw new Error(`Cannot compare with ${base}: is the history complete?`);
  const paths = diff.out.split("\n").filter((p) => p.startsWith(skillsPrefix)).map((p) => p.slice(skillsPrefix.length));
  return [...new Set(paths.filter((p) => p.includes("/") && !p.endsWith("/evals/baseline.json")).map((p) => p.split("/")[0]!))].sort();
}
