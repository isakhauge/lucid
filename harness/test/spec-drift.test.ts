import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "../src/core/paths";
import { driftReport, type DriftState } from "../src/ci/spec-drift";

const state: DriftState = { repo: "agentskills/agentskills", path: "docs/specification.mdx", sha: "a".repeat(40), releases: 0 };

test("no drift, no issue", () => {
  expect(driftReport(state, { sha: state.sha, releases: 0 })).toBeUndefined();
});

test("a changed spec links the compare view and gives the new state", () => {
  const body = driftReport(state, { sha: "b".repeat(40), releases: 0 })!;
  expect(body).toContain(`compare/${"a".repeat(40)}...${"b".repeat(40)}`);
  expect(body).toContain(`"sha": "${"b".repeat(40)}"`);
});

test("the first versioned release is reported", () => {
  expect(driftReport(state, { sha: state.sha, releases: 1, latestRelease: "v1.0.0" })).toContain("first versioned release: v1.0.0");
});

test("the committed state names the spec file", () => {
  const committed = JSON.parse(readFileSync(join(REPO_ROOT, ".github", "spec-drift.json"), "utf8")) as DriftState;
  expect(committed).toMatchObject({ repo: "agentskills/agentskills", path: "docs/specification.mdx" });
  expect(committed.sha).toMatch(/^[0-9a-f]{40}$/);
});
