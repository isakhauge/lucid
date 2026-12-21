#!/usr/bin/env bun
// One-off invariant check for the supercharge rewrite (docs/supercharge-spec.md 3.6, P4).
// Lists every markdown link, path and backticked name of an old SKILL.md body
// that the new body lacks. Exit 1 when anything is missing.
//
// Usage: bun tools/supercharge-invariants/check.ts <old> <new>
// Each side is a file path, or <git-rev>:<path> (read with `git show`).
import { existsSync, readFileSync } from "node:fs";

export type Invariants = { links: string[]; paths: string[]; names: string[] };

function stripFrontMatter(text: string): string {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n)?/, "");
}

export function extractInvariants(text: string): Invariants {
  // Fenced code keeps its links, URLs and paths, but its backticks are not names.
  const fenced: string[] = [];
  let body = stripFrontMatter(text).replace(/```[^\n]*\n([\s\S]*?)```/g, (_m, code: string) => {
    fenced.push(code.replace(/`/g, " "));
    return " ";
  });
  const links = new Set<string>();
  body = body.replace(/\[[^\]]*\]\(([^)\s]+)[^)]*\)/g, (_m, target: string) => {
    links.add(target);
    return " ";
  });
  const names = new Set<string>();
  body = body.replace(/`([^`\n]+)`/g, (_m, name: string) => {
    names.add(name.trim());
    return " ";
  });
  body = [body, ...fenced].join("\n");
  body = body.replace(/https?:\/\/\S+/g, (url) => {
    links.add(url.replace(/[.,;:)]+$/, ""));
    return " ";
  });
  const paths = new Set<string>();
  const pathRe = /(?:[\w.-]+\/)+[\w.-]*[\w-]|[\w-]+\.(?:md|ts|json|ya?ml|sh|txt)\b/g;
  for (const m of body.matchAll(pathRe)) paths.add(m[0].replace(/[.,;:]+$/, ""));
  return { links: [...links], paths: [...paths], names: [...names] };
}

export function findMissing(oldText: string, newText: string): string[] {
  const o = extractInvariants(oldText);
  const n = extractInvariants(newText);
  const miss = (kind: string, a: string[], b: string[]) =>
    a.filter((x) => !b.includes(x)).map((x) => `${kind}: ${x}`);
  return [
    ...miss("link", o.links, n.links),
    ...miss("name", o.names, n.names),
    ...miss("path", o.paths, n.paths),
  ];
}

function read(spec: string): string {
  if (existsSync(spec)) return readFileSync(spec, "utf8");
  const i = spec.indexOf(":");
  if (i > 0) {
    const r = Bun.spawnSync(["git", "show", spec]);
    if (r.exitCode === 0) return r.stdout.toString();
    throw new Error(`git show ${spec} failed: ${r.stderr.toString().trim()}`);
  }
  throw new Error(`not a file or <rev>:<path>: ${spec}`);
}

if (import.meta.main) {
  const [oldSpec, newSpec] = process.argv.slice(2);
  if (!oldSpec || !newSpec) {
    console.error("usage: bun tools/supercharge-invariants/check.ts <old> <new>   (file, or <rev>:<path>)");
    process.exit(2);
  }
  const missing = findMissing(read(oldSpec), read(newSpec));
  if (missing.length === 0) {
    console.log(`OK ${newSpec}: nothing missing`);
  } else {
    console.log(`MISSING ${missing.length} in ${newSpec}:`);
    for (const m of missing) console.log(`  ${m}`);
    process.exit(1);
  }
}
