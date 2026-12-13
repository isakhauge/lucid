/**
 * The weekly spec-drift watch (spec section 8.11): compares the Agent Skills spec with the state recorded in
 * .github/spec-drift.json, and opens or updates a `spec-drift` issue when the spec changed or a first versioned
 * release shipped. It makes no model call. A human resolves the issue by updating the recorded state.
 */
import { readFileSync } from "node:fs";

export interface DriftState {
  repo: string;
  path: string;
  /** The last commit to `path` that the Collection was checked against. */
  sha: string;
  /** Versioned releases of the spec repo seen so far. */
  releases: number;
}

export interface DriftCurrent {
  sha: string;
  releases: number;
  latestRelease?: string;
}

export const LABEL = "spec-drift";
export const TITLE = "Agent Skills spec changed";

/** The issue body when the spec drifted, or undefined when nothing changed. */
export function driftReport(state: DriftState, now: DriftCurrent): string | undefined {
  const lines: string[] = [];
  if (now.sha !== state.sha)
    lines.push(
      `- \`${state.path}\` changed: [compare ${state.sha.slice(0, 7)}...${now.sha.slice(0, 7)}](https://github.com/${state.repo}/compare/${state.sha}...${now.sha}).`,
    );
  if (now.releases > state.releases)
    lines.push(state.releases === 0 ? `- The spec shipped its first versioned release${now.latestRelease ? `: ${now.latestRelease}` : ""}.` : `- New spec releases: ${now.releases - state.releases}${now.latestRelease ? `, latest ${now.latestRelease}` : ""}.`);
  if (lines.length === 0) return undefined;
  return [
    `The [Agent Skills spec](https://github.com/${state.repo}/blob/main/${state.path}) moved since the state in \`.github/spec-drift.json\`:`,
    "",
    ...lines,
    "",
    "Check the Linter's Profiles and rules against the change (spec sections 3 and 8.11). Then set `sha` and `releases` in `.github/spec-drift.json` to the values below, and close this issue.",
    "",
    "```json",
    JSON.stringify({ ...state, sha: now.sha, releases: now.releases }, null, 2),
    "```",
  ].join("\n");
}

async function gh<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`https://api.github.com/${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "User-Agent": "skills-harness-spec-drift",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok && res.status !== 422) throw new Error(`GitHub ${init.method ?? "GET"} ${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

async function main(): Promise<void> {
  const [statePath = ".github/spec-drift.json"] = process.argv.slice(2);
  const own = process.env.GITHUB_REPOSITORY;
  if (!own || !process.env.GITHUB_TOKEN) throw new Error("GITHUB_REPOSITORY and GITHUB_TOKEN are required");
  const state = JSON.parse(readFileSync(statePath, "utf8")) as DriftState;

  const commits = await gh<{ sha: string }[]>(`repos/${state.repo}/commits?path=${encodeURIComponent(state.path)}&per_page=1`);
  const releases = await gh<{ tag_name: string }[]>(`repos/${state.repo}/releases?per_page=100`);
  const now: DriftCurrent = { sha: commits[0]?.sha ?? state.sha, releases: releases.length, latestRelease: releases[0]?.tag_name };
  const body = driftReport(state, now);
  if (!body) {
    console.log(`No drift: ${state.path} is at ${state.sha.slice(0, 7)}, ${state.releases} release(s).`);
    return;
  }
  await gh(`repos/${own}/labels`, { method: "POST", body: JSON.stringify({ name: LABEL, color: "d93f0b", description: "The Agent Skills spec changed" }) });
  const open = await gh<{ number: number }[]>(`repos/${own}/issues?state=open&labels=${LABEL}&per_page=1`);
  if (open[0]) {
    await gh(`repos/${own}/issues/${open[0].number}`, { method: "PATCH", body: JSON.stringify({ body }) });
    console.log(`Updated issue #${open[0].number}.`);
  } else {
    const created = await gh<{ number: number }>(`repos/${own}/issues`, { method: "POST", body: JSON.stringify({ title: TITLE, body, labels: [LABEL] }) });
    console.log(`Opened issue #${created.number}.`);
  }
}

if (import.meta.main) await main();
