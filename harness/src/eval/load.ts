import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { gitEnv } from "./mac-git";
import { removeRunTemp } from "./run";
import { caseName, KINDS, type Kind, SCAFFOLD_FILE, stage, STAGED_DIR } from "./stage";

/** A case that a paid run could not use, and why. */
export interface LoadProblem {
  case: string;
  problem: string;
}

export interface LoadReport {
  cases: number;
  /** Cases with a scaffold. */
  scaffolds: number;
  problems: LoadProblem[];
  /** Older cases that make their repo in the prompt. They are named, and do not fail the check. */
  known: string[];
}

export interface LoadOptions {
  pluginRoot: string;
  repoRoot: string;
  skills: string[];
  kinds?: readonly Kind[];
  cases?: readonly string[];
  /** The command that starts Claude Code; tests pass a fake. */
  claude?: string[];
  known?: readonly string[];
}

/**
 * Older quality cases that make their repo in the prompt, by skill. In a run the repo is refused, so their scores say little.
 * Take a case out when it gets a scaffold, and add none.
 */
const REPO_IN_PROMPT: Record<string, string[]> = {
  "building-deliver-tickets": ["merge-conflict"],
  "git": ["declines-session", "routes-history"],
  "git-arrange-checkouts": ["from-named-point", "keeps-merged-branch", "keeps-work", "name-taken", "unmerged-stays"],
  "git-commit-changes": ["leaves-secret", "staged-part", "two-purposes", "unfinished-merge"],
  "git-locate-root": ["bare", "linked", "path-with-space", "subfolder"],
  "git-merge-branches": ["both-intents", "breaks-without-conflict", "intents-conflict", "shared-branch", "way-back"],
  "git-open-pull-request": ["honest-checks", "keeps-person-text", "no-remote", "secret-in-diff", "template"],
  "git-trace-history": ["churn", "first-bad-commit", "no-reason", "past-formatting", "range"],
  "workspace-clear-files": ["unsaved-checkout"],
};
export const KNOWN = Object.entries(REPO_IN_PROMPT).flatMap(([skill, cases]) => cases.map((c) => caseName(skill, "quality", c)));

/** A prompt that has the agent make a git repo. The shell sandbox of a run refuses the writes of `git init`. */
export const MAKES_REPO = /\bgit init\b/;

/**
 * Answers as the Messages API does, with one word. The agent of each run talks to this server on this computer only, so no model is called.
 */
function standIn() {
  return Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      if (!new URL(req.url).pathname.endsWith("/messages")) return new Response("{}", { status: 404 });
      const { model, stream } = (await req.json()) as { model: string; stream?: boolean };
      const message = { id: "msg_stand_in", type: "message", role: "assistant", model, usage: { input_tokens: 0, output_tokens: 0 } };
      if (!stream) return Response.json({ ...message, content: [{ type: "text", text: "FAIL" }], stop_reason: "end_turn", stop_sequence: null });
      const events = [
        { type: "message_start", message: { ...message, content: [], stop_reason: null, stop_sequence: null } },
        { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
        { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "FAIL" } },
        { type: "content_block_stop", index: 0 },
        { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 0 } },
        { type: "message_stop" },
      ];
      return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
    },
  });
}

/** The cases that the tool could not load, from its lines `✗ <folder of the case>: <reason>`. */
function notLoaded(stderr: string): LoadProblem[] {
  return [...stderr.matchAll(/^✗ (.+?): (.+)$/gm)].map(([, dir, problem]) => ({ case: basename(dir!), problem: `does not load: ${problem}` }));
}

interface Result {
  cases?: { name: string; arms?: { with?: { error?: string | null; tracePath?: string }[] } }[];
}

/**
 * Loads each case and runs each scaffold with `claude plugin eval` itself, as a paid run does, and calls no model: it has an
 * empty home, no login, a made-up key, and a stand-in on this computer in place of the API.
 */
export async function loadCases(opts: LoadOptions): Promise<LoadReport> {
  const staged = stage(opts.pluginRoot, opts.skills, opts.kinds ?? KINDS, opts.repoRoot, opts.cases);
  const home = mkdtempSync(join(tmpdir(), "harness-load-"));
  const server = standIn();
  const problems: LoadProblem[] = [];
  const known: string[] = [];
  try {
    mkdirSync(join(home, "claude"));
    const env = {
      PATH: gitEnv(staged.root).PATH, ...(process.env.TMPDIR ? { TMPDIR: process.env.TMPDIR } : {}), HOME: home, CLAUDE_CONFIG_DIR: join(home, "claude"),
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${server.port}`, ANTHROPIC_API_KEY: "made-up", CLAUDE_CODE_MAX_RETRIES: "0", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    };
    const call = async (name: string, ...more: string[]) => {
      const json = join(home, `${name}.json`);
      const child = Bun.spawn([...(opts.claude ?? ["claude"]), "plugin", "eval", staged.root, "--eval-dir", STAGED_DIR, "--model", "sonnet", "--judge-model", "sonnet", "--runs", "1", "--ablation", "none",
        "--threshold", "0", "--no-publish", "--trust-plugin", "--keep-temp", "--output-dir", join(home, name), "--json", json, "--concurrency", "8", ...more], { env, stdout: "ignore", stderr: "pipe" });
      const stderr = await new Response(child.stderr).text();
      await child.exited;
      return { stderr, result: existsSync(json) ? (JSON.parse(readFileSync(json, "utf8")) as Result) : undefined };
    };

    // The tool loads every case before it looks for the one it was asked for, so a name that no case has starts nothing.
    const loaded = await call("load", "--case", "no-such-case");
    problems.push(...notLoaded(loaded.stderr));
    if (problems.length === 0 && !/no-such-case|no (?:eval )?cases/i.test(loaded.stderr)) problems.push({ case: "all", problem: `Claude Code loaded nothing: ${loaded.stderr.trim().slice(0, 400)}` });

    const bad = new Set(problems.map((p) => p.case));
    /** The cases by the text of their scaffold. The Runner gives most `repo` cases the same one, and one run says enough about it. */
    const scaffolds = new Map<string, string[]>();
    for (const { name } of staged.cases) {
      const dir = join(staged.root, STAGED_DIR, name);
      if (existsSync(join(dir, SCAFFOLD_FILE))) {
        const text = readFileSync(join(dir, SCAFFOLD_FILE), "utf8");
        if (!bad.has(name)) scaffolds.set(text, [...(scaffolds.get(text) ?? []), name]);
        continue;
      }
      const prompt = join(dir, "prompt.md");
      if (existsSync(prompt) && MAKES_REPO.test(readFileSync(prompt, "utf8"))) {
        if ((opts.known ?? KNOWN).includes(name)) known.push(name);
        else problems.push({ case: name, problem: `makes a git repo in its prompt, which the sandbox of a run refuses: build it in ${SCAFFOLD_FILE}` });
      }
    }

    // One case for each scaffold runs now, up to the first answer of the stand-in.
    const first = new Map([...scaffolds.values()].map((names) => [names[0]!, names]));
    for (const c of readdirSync(join(staged.root, STAGED_DIR))) if (!first.has(c)) rmSync(join(staged.root, STAGED_DIR, c), { recursive: true, force: true });
    if (first.size > 0) {
      const { stderr, result } = await call("run", "--scaffold", "--allow-tools", "Write", "Edit");
      const runs = new Map((result?.cases ?? []).map((c) => [c.name, c.arms?.with?.[0]]));
      for (const [name, names] of first) {
        const run = runs.get(name);
        if (run?.tracePath) removeRunTemp(run.tracePath);
        const problem = run ? run.error : `did not run: ${stderr.trim().slice(0, 400) || "the tool gave no reason"}`;
        if (problem) problems.push(...names.map((n) => ({ case: n, problem })));
      }
    }
    return { cases: staged.cases.length, scaffolds: [...scaffolds.values()].flat().length, problems, known };
  } finally {
    server.stop(true);
    rmSync(staged.root, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
}

export function formatLoad(r: LoadReport): string {
  const lines = r.problems.map((p) => `${p.case}: ${p.problem}`);
  if (r.known.length > 0) lines.push(`${r.known.length} older case(s) make a git repo in the prompt, which a run refuses. Give each a ${SCAFFOLD_FILE} before you trust its score: ${r.known.join(", ")}`);
  lines.push(`${r.cases} case(s) loaded as in a paid run, ${r.scaffolds} with a scaffold that ran, ${r.problems.length} problem(s). No model was called.`);
  return lines.join("\n");
}
