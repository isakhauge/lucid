import { rmSync } from "node:fs";
import { basename } from "node:path";
import type { Runners } from "./loop";

/** The author of the loop's own commits. */
export const LOOP_EMAIL = "lucid-harness@users.noreply.github.com";
/** How the folder name of each of the loop's worktrees starts. */
export const WORKTREE_PREFIX = "harness-improve-";
const LOCK = /^harness improve (\d+) ([0-9a-f]{40,64})$/;

export const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return { ok: r.exitCode === 0, out: r.stdout.toString().trim(), err: r.stderr.toString().trim() };
};

/** The lock on each worktree of the loop. It proves later who made the worktree, in which process and from which commit. */
export const lockReason = (start: string) => `harness improve ${process.pid} ${start}`;

export interface PullRequest {
  url: string;
  state: string;
}

/** The pull requests of a branch, open or not. It throws when GitHub does not answer, because "none" would then be a guess. */
export async function pullRequests(gh: Runners["gh"], cwd: string, branch: string): Promise<PullRequest[]> {
  const r = await gh(["pr", "list", "--head", branch, "--state", "all", "--json", "url,state"], cwd);
  if (!r.ok) throw new Error(`gh pr list: ${r.stderr?.trim() || r.stdout.trim() || "no answer"}`);
  return JSON.parse(r.stdout) as PullRequest[];
}

/** The commit of a branch on the remote, or undefined when the remote has no such branch. It throws when the remote does not answer. */
export function remoteTip(repoRoot: string, remote: string, branch: string): string | undefined {
  const r = git(repoRoot, "ls-remote", remote, `refs/heads/${branch}`);
  if (!r.ok) throw new Error(`git ls-remote: ${r.err}`);
  return r.out.split(/\s/)[0] || undefined;
}

export interface Worktree {
  path: string;
  branch: string;
  /** The process that made it. */
  pid: number;
  /** The commit it was made from. */
  start: string;
}

/** The worktrees that carry the loop's own lock, on a branch of the loop. Anything else is not the loop's to touch. */
function ownWorktrees(repoRoot: string): Worktree[] {
  return git(repoRoot, "worktree", "list", "--porcelain").out.split(/\r?\n\r?\n/).flatMap((block) => {
    const field = (name: string) => new RegExp(`^${name} (.*?)\\r?$`, "m").exec(block)?.[1];
    const [path, ref, lock] = [field("worktree"), field("branch"), LOCK.exec(field("locked") ?? "")];
    if (!path || !lock || !ref?.startsWith("refs/heads/improve/") || !basename(path).startsWith(WORKTREE_PREFIX)) return [];
    return [{ path, branch: ref.slice("refs/heads/".length), pid: Number(lock[1]), start: lock[2]! }];
  });
}

/** True while another process with this id runs. */
function running(pid: number): boolean {
  if (pid === process.pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as { code?: string }).code !== "ESRCH";
  }
}

export function removeWorktree(repoRoot: string, path: string): void {
  git(repoRoot, "worktree", "unlock", path);
  git(repoRoot, "worktree", "remove", "--force", path);
  rmSync(path, { recursive: true, force: true });
}

export interface Settled {
  branch: string;
  removed: boolean;
  reason: string;
  /** The open pull request of the branch, which keeps it. */
  prUrl?: string;
}

/** Removes a worktree of the loop with its branch, here and on the remote. It stays when it has an open pull request or someone else's work, or when that is not known. */
export async function settle(repoRoot: string, remote: string, gh: Runners["gh"], wt: Worktree): Promise<Settled> {
  const { branch } = wt;
  const keep = (reason: string, prUrl?: string): Settled => ({ branch, removed: false, reason, ...(prUrl ? { prUrl } : {}) });
  try {
    const tip = git(repoRoot, "rev-parse", `refs/heads/${branch}`).out;
    const others = git(repoRoot, "log", "--format=%ae%n%ce", `${wt.start}..${tip}`);
    if (!others.ok) return keep(`its commits cannot be read: ${others.err}`);
    if (others.out.split("\n").some((email) => email && email !== LOOP_EMAIL)) return keep("it has a commit that the loop did not make");
    const onRemote = remoteTip(repoRoot, remote, branch);
    if (onRemote) {
      if (onRemote !== tip) return keep(`${remote} has another commit on it`);
      const prs = await pullRequests(gh, repoRoot, branch);
      const open = prs.find((p) => p.state === "OPEN");
      if (open) return keep(`its pull request is open: ${open.url}`, open.url);
      // A closed pull request still shows its branch, so that one stays on the remote.
      if (prs.length === 0) {
        const gone = git(repoRoot, "push", "-q", `--force-with-lease=refs/heads/${branch}:${tip}`, remote, `:refs/heads/${branch}`);
        if (!gone.ok) return keep(`git push --delete: ${gone.err}`);
      }
    }
    removeWorktree(repoRoot, wt.path);
    const gone = git(repoRoot, "branch", "-D", branch);
    return gone.ok ? { branch, removed: true, reason: "left by a run that did not finish" } : keep(`git branch -D: ${gone.err}`);
  } catch (e) {
    return keep((e as Error).message);
  }
}

/** Settles what earlier runs left when they were stopped. */
export async function settleLeftovers(repoRoot: string, remote: string, gh: Runners["gh"]): Promise<Settled[]> {
  const out: Settled[] = [];
  for (const wt of ownWorktrees(repoRoot))
    out.push(running(wt.pid) ? { branch: wt.branch, removed: false, reason: `the run that made it (process ${wt.pid}) is still going` } : await settle(repoRoot, remote, gh, wt));
  return out;
}
