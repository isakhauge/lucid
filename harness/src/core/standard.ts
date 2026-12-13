import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Rule } from "../lint/registry";
import { STANDARD_DIR } from "../standard/areas";
import { buildStandard } from "../standard/generate";

/** Rewrites standard/ from the registry; returns the repo paths it changed. */
export function writeStandard(repoRoot: string, rules: Rule[]): string[] {
  const dir = join(repoRoot, STANDARD_DIR);
  const existing = new Map<string, string>();
  if (existsSync(dir))
    for (const f of readdirSync(dir)) if (f.endsWith(".md")) existing.set(`${STANDARD_DIR}${f}`, readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n"));
  const written: string[] = [];
  for (const [path, text] of buildStandard(existing, rules)) {
    if (existing.get(path) === text) continue;
    const full = join(repoRoot, ...path.split("/"));
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
    written.push(path);
  }
  return written;
}
