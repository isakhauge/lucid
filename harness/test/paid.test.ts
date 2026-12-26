import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { loadConfig } from "../src/core/config";
import { saveScore, triggerHash } from "../src/improve/trigger-score";
import { openStore } from "../src/store/db";

const REPO = join(import.meta.dir, "..", "..");
const tmp = realpathSync(mkdtempSync(join(tmpdir(), "harness-paid-test-")));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(r.stderr.toString());
};

/**
 * The real CLI in a small repo of its own, so that a command that does start a fix cannot touch this one. Its `claude`
 * and `gh` are fakes, first on the PATH and in HARNESS_CLAUDE: each start of `claude` adds a line to a file.
 */
function sandbox() {
  const at = mkdtempSync(join(tmp, "repo-"));
  const [root, remote, bin, home] = ["root", "remote", "bin", "home"].map((d) => join(at, d)) as [string, string, string, string];
  for (const d of [root, remote, bin, home]) mkdirSync(d);
  for (const f of ["harness/src", "harness/config.json", "harness/package.json", "package.json", "standard", "taxonomy.yaml", "layers.yaml", "GLOSSARY.md", "plugins/lucid/.claude-plugin", "plugins/lucid/skills/git"])
    cpSync(join(REPO, f), join(root, f), { recursive: true });
  git(remote, "init", "-q", "--bare");
  git(root, "init", "-q", "-b", "main");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "init");
  git(root, "remote", "add", "origin", remote);
  git(root, "push", "-q", "origin", "main");

  const started = join(at, "claude-started");
  const fake = (name: string, body: string) => {
    writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  fake("claude", `cat > /dev/null; echo "$*" >> '${started}'; echo '{"result":"MISS","is_error":true,"total_cost_usd":0.01}'`);
  fake("gh", "echo '[]'");

  const run = (...args: string[]) => {
    const r = Bun.spawnSync([process.execPath, join(root, "harness", "src", "cli.ts"), ...args], {
      cwd: root,
      env: {
        HOME: home, PATH: [bin, dirname(process.execPath), dirname(Bun.which("git")!), "/usr/bin", "/bin"].join(delimiter), HARNESS_CLAUDE: JSON.stringify([join(bin, "claude")]),
        LUCID_HARNESS_HOME: join(home, "store"), LUCID_HARNESS_TRANSCRIPTS: join(home, "transcripts"), CLAUDE_CONFIG_DIR: join(home, "claude"), GIT_CONFIG_GLOBAL: "/dev/null",
      },
    });
    return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString(), starts: existsSync(started) ? readFileSync(started, "utf8").trim().split("\n").length : 0 };
  };
  mkdirSync(join(home, "store"));
  return { root, home, run, db: () => openStore(join(home, "store", "store.sqlite")) };
}

/** A sandbox with one queued Finding of `git`: a regression, or a missed trigger with a trigger score. */
function withFinding(kind: "regression" | "missed-trigger" | "none") {
  const s = sandbox();
  const db = s.db();
  if (kind === "regression") {
    const e = db.query("INSERT INTO eval_runs (run_key, started_at, budget, cap_usd, spent_usd, partial) VALUES ('k', 1, 'ci', 5, 1, 0) RETURNING id").get() as { id: number };
    db.query("INSERT INTO eval_results (eval_run_id, skill, kind, model, case_name, score, runs, passed_runs, passed, verdict) VALUES (?, 'git', 'quality', 'claude-sonnet-5-6', 'c', 0.2, 3, 0, 0, 'confirmed')").run(e.id);
  } else if (kind === "missed-trigger") {
    for (const f of ["a", "b", "c"])
      db.query("INSERT INTO missed_trigger_candidates (session_id, turn_fingerprint, candidate_skill, judge_verdict, prompt_at) VALUES ('s', ?, 'lucid:git', 'plausible_miss', ?)").run(f, Date.now());
    saveScore(db, { skill: "git", textHash: triggerHash(join(s.root, "plugins", "lucid", "skills"), "git"), mean: 0.5, cases: 8, runs: 24, models: ["m-1"], costUsd: 1.8, measuredAt: 1 });
  }
  db.close();
  return s;
}

const SLOW = 30_000;

// The fakes are shell scripts on the PATH.
describe.skipIf(process.platform === "win32")("harness improve", () => {
  const { local } = loadConfig().budgetUsd;

  test("without --paid it shows the fix, its runs and the most it can cost, and starts nothing", () => {
    const s = withFinding("regression");
    const r = s.run("improve");
    expect(r).toMatchObject({ code: 0, starts: 0 });
    expect(r.out).toMatch(/git regression: .*\d+ agent run\(s\)/);
    expect(r.out).toContain(`the most it can cost is $${local.toFixed(2)} plus the run that is under way`);
    expect(r.out).toContain(`Nothing was started. To pay for it: bun run harness improve --cap ${local} --paid`);
    // The same with the older flag, which also wins when both are given.
    expect(s.run("improve", "--dry-run").starts).toBe(0);
    expect(s.run("improve", "--paid", "--dry-run").starts).toBe(0);
    const json = JSON.parse(s.run("improve", "--json").out) as { paid: boolean; capUsd: number; attempts: { plan: { runs: number } }[] };
    expect(json).toMatchObject({ paid: false, capUsd: local });
    expect(json.attempts[0]!.plan.runs).toBeGreaterThan(0);
  }, SLOW);

  test("neither does it with --measure and a higher cap", () => {
    const r = withFinding("missed-trigger").run("improve", "--measure", "--cap", "3");
    expect(r).toMatchObject({ code: 0, starts: 0 });
    expect(r.out).toMatch(/git missed-trigger: .*24 agent run\(s\), about \$1\.80/);
    expect(r.out).toContain("Nothing was started. To pay for it: bun run harness improve --measure --cap 3 --paid");
  }, SLOW);

  test("with nothing to pay for, it offers no paid run", () => {
    const r = withFinding("none").run("improve");
    expect(r).toMatchObject({ code: 0, starts: 0 });
    expect(r.out).not.toContain("--paid");
  }, SLOW);

  test("with --paid it starts the fix, and shows the plan first", () => {
    const r = withFinding("regression").run("improve", "--paid");
    expect(r.starts).toBe(1);
    expect(r.err).toMatch(/git regression: .*\d+ agent run\(s\)/);
    expect(r.err).toContain(`$${local.toFixed(2)} plus the run that is under way`);
  }, SLOW);

  test("an argument that it does not know starts nothing", () => {
    const s = withFinding("regression");
    for (const arg of ["--dryrun", "mesure"]) {
      const r = s.run("improve", "--paid", arg);
      expect(r).toMatchObject({ code: 1, starts: 0 });
      expect(r.err).toContain(`Unknown argument: ${arg}`);
    }
  }, SLOW);
});

describe.skipIf(process.platform === "win32")("harness eval", () => {
  const { local } = loadConfig().budgetUsd;
  const ONE = ["git", "--kind", "trigger", "--case", "locate-plain"];

  test("without --paid it shows the runs and the most they can cost, and starts nothing", () => {
    const s = sandbox();
    const r = s.run("eval", ...ONE);
    expect(r).toMatchObject({ code: 0, starts: 0 });
    expect(r.out).toContain("5 agent run(s) in all");
    expect(r.out).toContain(`the most it can cost is $${local.toFixed(2)} plus the runs that are under way`);
    expect(r.out).toContain("Nothing was started. To pay for it: bun run harness eval git --kind trigger --case locate-plain --paid");
    // No names means every skill, and a cap counts in the plan too.
    expect(s.run("eval").starts).toBe(0);
    expect(s.run("eval", ...ONE, "--cap", "0.5").out).toContain("the most it can cost is $0.50 plus");
    expect(JSON.parse(s.run("eval", ...ONE, "--json").out)).toMatchObject({ paid: false, agentRuns: 5, capUsd: local });
    expect(existsSync(join(s.root, "dist", "evals"))).toBe(false);
  }, SLOW);

  test("with --paid it starts, also as the gate of the Improvement Loop calls it", () => {
    expect(sandbox().run("eval", ...ONE, "--paid").starts).toBeGreaterThan(0);
    expect(sandbox().run("eval", "git", "--json", "--paid", "--budget", "local", "--cap", "0.7000", "--kind", "trigger").starts).toBeGreaterThan(0);
  }, SLOW);

  test("the free checks stay free, also next to --paid", () => {
    const s = sandbox();
    for (const flag of ["--static", "--estimate"]) for (const more of [[], ["--paid"]]) expect(s.run("eval", "git", flag, ...more).starts).toBe(0);
    // The small repo has lint errors that this one has not, so a Baseline that is up to date does not match there.
    const r = s.run("eval", "git", "--static");
    expect(r.out + r.err).toContain("git: static Baseline");
    expect(s.run("eval", ...ONE, "--estimate").out).not.toContain("To pay for it");
  }, SLOW);

  test("an argument that it does not know starts nothing", () => {
    const r = sandbox().run("eval", ...ONE, "--paid", "--statc");
    expect(r).toMatchObject({ code: 1, starts: 0 });
    expect(r.err).toContain("Unknown argument: --statc");
  }, SLOW);
});

describe.skipIf(process.platform === "win32")("harness store nightly", () => {
  /** Two requests that only a person can have written, near the description of `git`, in turns that started no skill. */
  function withRequests() {
    const s = sandbox();
    const lines = [JSON.stringify({ type: "attachment", attachment: { type: "skill_listing", names: ["lucid:git"], isInitial: true } })];
    ["commit these changes and push the branch", "resolve the merge conflicts on this branch"].forEach((content, i) => {
      const timestamp = new Date(Date.now() - (i + 1) * 3_600_000).toISOString();
      lines.push(JSON.stringify({ type: "user", sessionId: "s", uuid: `u${i}`, timestamp, origin: { kind: "human" }, promptSource: "typed", message: { role: "user", content } }));
      lines.push(JSON.stringify({ type: "assistant", sessionId: "s", uuid: `a${i}`, timestamp, message: { role: "assistant", content: [{ type: "text", text: "ok" }] } }));
    });
    mkdirSync(join(s.home, "transcripts"));
    writeFileSync(join(s.home, "transcripts", "s.jsonl"), lines.join("\n"));
    return s;
  }
  const cap = loadConfig().budgetUsd.storeJudge;

  test("without --paid it does the free part, says what the judge can cost, and starts no judge", () => {
    const s = withRequests();
    const r = s.run("store", "nightly");
    expect(r).toMatchObject({ code: 0, starts: 0 });
    expect(r.out).toContain("2 new candidate(s), 0 judged");
    expect(r.out).toContain(`2 request(s) wait for the judge, one model call each. The cap is $${cap.toFixed(2)}, checked before each call, so the most it can cost is $${cap.toFixed(2)} plus the call that is under way.`);
    expect(r.out).toContain("Nothing was paid. To have them judged: bun run harness store nightly --paid");
    // What the SessionEnd hook runs, also an older one.
    expect(s.run("store", "nightly", "--no-judge").starts).toBe(0);
    expect(s.run("store", "nightly", "--paid", "--no-judge").starts).toBe(0);
  }, SLOW);

  test("with --paid the judge runs", () => {
    const r = withRequests().run("store", "nightly", "--paid");
    expect(r).toMatchObject({ code: 0, starts: 2 });
    expect(r.out).toContain("2 judged");
    expect(r.out).not.toContain("To have them judged");
  }, SLOW);

  test("an argument that it does not know starts nothing", () => {
    const r = withRequests().run("store", "nightly", "--paid", "--nojudge");
    expect(r).toMatchObject({ code: 1, starts: 0 });
    expect(r.err).toContain("Unknown argument: --nojudge");
  }, SLOW);
});
