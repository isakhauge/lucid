import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { CATALOG_FILE, CATALOG_SKILL, catalogDoors, catalogFiles } from "../lint/catalog";
import { loadCorpus } from "../lint/corpus";
import { vendor } from "../lint/vendor";
import type { Command } from "./command";

export const vendorCommand: Command = {
  path: ["vendor"],
  summary: "Copy Shared Files into skills: vendor <shared/part/file> <skill...>; with no args, refresh every copy from its source.",
  async run(args) {
    const [path, ...skills] = args;
    try {
      const r = vendor(REPO_ROOT, SKILLS_DIR, path, skills);
      const lines = [...r.written.map((w) => `wrote ${w}`), `${r.written.length} written, ${r.unchanged.length} unchanged`];
      return { ok: true, message: lines.join("\n"), data: r };
    } catch (err) {
      return { ok: false, message: (err as Error).message };
    }
  },
};

export const catalogCommand: Command = {
  path: ["catalog"],
  summary: `Write the Front Door catalog that ${CATALOG_SKILL} reads, ${CATALOG_FILE}, and its \`metadata.requires\`, from each Front Door's description.`,
  async run() {
    const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
    if (!corpus.skills.some((s) => s.name === CATALOG_SKILL)) return { ok: false, message: `No skill ${CATALOG_SKILL}` };
    const dir = join(SKILLS_DIR, CATALOG_SKILL);
    mkdirSync(join(dir, "references"), { recursive: true });
    for (const [path, text] of Object.entries(catalogFiles(corpus.skills))) writeFileSync(join(dir, path), text);
    return { ok: true, message: `wrote ${CATALOG_SKILL}/${CATALOG_FILE}: ${catalogDoors(corpus.skills).length} Front Door(s)` };
  },
};
