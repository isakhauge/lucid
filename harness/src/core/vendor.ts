import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { canCarryHeader, partPath, vendoredFrom, vendoredText } from "../lint/shared";
import { loadSkills } from "../lint/skill";

export interface VendorResult {
  /** Copies written, as `<skill>/<path>`. */
  written: string[];
  /** Copies already in sync, left alone. */
  unchanged: string[];
}

function writeCopy(repoRoot: string, skillsDir: string, sharedPath: string, skill: string, result: VendorResult): void {
  const inSkill = partPath(sharedPath)!;
  const target = join(skillsDir, skill, ...inSkill.split("/"));
  const text = vendoredText(sharedPath, readFileSync(join(repoRoot, ...sharedPath.split("/")), "utf8"));
  const label = `${skill}/${inSkill}`;
  if (existsSync(target) && readFileSync(target, "utf8").replace(/\r\n/g, "\n") === text) {
    result.unchanged.push(label);
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, text);
  result.written.push(label);
}

/**
 * Vendors Shared Files into skills. With a Shared File and skill names, writes those copies.
 * With neither, rewrites every existing copy from its source. Throws on a bad path, type or name.
 */
export function vendor(repoRoot: string, skillsDir: string, sharedPath?: string, skills: string[] = []): VendorResult {
  const result: VendorResult = { written: [], unchanged: [] };
  const all = loadSkills(skillsDir);
  if (sharedPath === undefined) {
    for (const s of all) {
      for (const [, text] of s.files) {
        const source = vendoredFrom(text);
        if (source === undefined) continue;
        if (!existsSync(join(repoRoot, ...source.split("/")))) throw new Error(`${s.name}: vendored from ${source}, which does not exist`);
        writeCopy(repoRoot, skillsDir, source, s.name, result);
      }
    }
    return result;
  }
  const path = sharedPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (partPath(path) === undefined) throw new Error(`${path}: a Shared File is shared/references|scripts|assets/<file>`);
  if (!canCarryHeader(path)) throw new Error(`${path}: this file type cannot carry the generated-from header`);
  if (!existsSync(join(repoRoot, ...path.split("/")))) throw new Error(`${path} does not exist`);
  if (skills.length === 0) throw new Error("name at least one skill to vendor into");
  const missing = skills.filter((n) => !all.some((s) => s.name === n));
  if (missing.length > 0) throw new Error(`No such skill: ${missing.join(", ")}`);
  for (const skill of skills) writeCopy(repoRoot, skillsDir, path, skill, result);
  return result;
}
