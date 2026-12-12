import { defineRule } from "../registry";
import { files, VALID_BODY, withFm, withMeta } from "./fixture";
import { NAME_PATTERN } from "./fm";
import { isModelInvoked, meta, violation } from "./util";

export const METADATA_KEYS = ["domain", "task-type", "deliverable", "version", "status", "successor", "requires", "invocation-reason"];
export const REQUIRED_METADATA = ["domain", "task-type", "deliverable", "version", "status"];
export const TASK_TYPES = ["sequential", "mixed", "judgment"];
export const STATUSES = ["scoped", "migrating", "active", "deprecated"];
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/;
const PLUGIN = "isakhauge-skills";

export const META_001 = defineRule({
  id: "META-001",
  severity: "error",
  profiles: ["claude-code", "portable"],
  statement: "`metadata` uses only the Collection's closed key set, and holds the required keys `domain`, `task-type`, `deliverable`, `version` and `status`.",
  rationale: "All Collection data lives in one closed mapping, so every skill can be read, checked and exported the same way (spec section 3.3).",
  fixtures: {
    pass: [{ note: "required keys only", files: files() }],
    fail: [
      { note: "no metadata", files: files(withFm({ metadata: undefined })) },
      { note: "missing version", files: files(withMeta({ version: undefined })) },
      { note: "unknown key", files: files(withMeta({ author: "someone" })) },
    ],
  },
  check(skill) {
    if (!skill.frontmatter) return [];
    const m = meta(skill);
    if (!m) return [violation("`metadata` is missing")];
    return [
      ...REQUIRED_METADATA.filter((k) => !(k in m)).map((k) => violation(`\`metadata.${k}\` is required`)),
      ...Object.keys(m).filter((k) => !METADATA_KEYS.includes(k)).map((k) => violation(`\`metadata.${k}\` is not in the closed key set`)),
    ];
  },
});

export const META_002 = defineRule({
  id: "META-002",
  severity: "error",
  profiles: ["claude-code", "portable"],
  statement: "`metadata` values are well formed: `task-type` and `status` from their lists, `version` SemVer, `deliverable` one line, `domain` a lowercase id of at most 12 characters.",
  rationale: "The Harness computes releases, routing and density budgets from these values (spec sections 3.3, 6, 13).",
  fixtures: {
    pass: [{ note: "well-formed values", files: files() }],
    fail: [
      { note: "unknown task type", files: files(withMeta({ "task-type": "creative" })) },
      { note: "unknown status", files: files(withMeta({ status: "draft" })) },
      { note: "version not SemVer", files: files(withMeta({ version: "1.0" })) },
      { note: "deliverable on two lines", files: files(withMeta({ deliverable: "A thing.\nAnd another." })) },
      { note: "domain too long", files: files(withMeta({ domain: "authoringdomain" })) },
    ],
  },
  check(skill) {
    const m = meta(skill);
    if (!m) return [];
    const out = [];
    const str = (k: string) => (typeof m[k] === "string" ? (m[k] as string) : undefined);
    const tt = str("task-type");
    if (tt !== undefined && !TASK_TYPES.includes(tt)) out.push(violation(`\`metadata.task-type\` "${tt}" is not one of ${TASK_TYPES.join(", ")}`));
    const st = str("status");
    if (st !== undefined && !STATUSES.includes(st)) out.push(violation(`\`metadata.status\` "${st}" is not one of ${STATUSES.join(", ")}`));
    const v = str("version");
    if (v !== undefined && !SEMVER.test(v)) out.push(violation(`\`metadata.version\` "${v}" is not SemVer`));
    const d = str("deliverable");
    if (d !== undefined && (d.trim() === "" || d.trim().includes("\n"))) out.push(violation("`metadata.deliverable` must be one non-empty line"));
    const dom = str("domain");
    if (dom !== undefined && !/^[a-z]{1,12}$/.test(dom)) out.push(violation(`\`metadata.domain\` "${dom}" must be one lowercase noun of at most 12 letters`));
    return out;
  },
});

export const META_003 = defineRule({
  id: "META-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A `deprecated` skill names its `successor` (a skill name or `none`); only a deprecated skill has one.",
  rationale: "Retirement leaves a redirect, so users of a deprecated skill find its replacement (spec section 13.4).",
  fixtures: {
    pass: [
      { note: "active, no successor", files: files() },
      { note: "deprecated with successor", files: files(withMeta({ status: "deprecated", successor: "fixture-next" })) },
    ],
    fail: [
      { note: "deprecated without successor", files: files(withMeta({ status: "deprecated" })) },
      { note: "successor on an active skill", files: files(withMeta({ successor: "fixture-next" })) },
      { note: "successor not a name", files: files(withMeta({ status: "deprecated", successor: "Fixture Next" })) },
    ],
  },
  check(skill) {
    const m = meta(skill);
    if (!m) return [];
    const succ = m.successor;
    if (m.status === "deprecated") {
      if (typeof succ !== "string") return [violation("a deprecated skill needs `metadata.successor`")];
      if (succ !== "none" && !NAME_PATTERN.test(succ)) return [violation(`\`metadata.successor\` "${succ}" is not a skill name or \`none\``)];
      return [];
    }
    return succ !== undefined ? [violation("`metadata.successor` is only for deprecated skills")] : [];
  },
});

export const META_004 = defineRule({
  id: "META-004",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A Model-invoked Skill records why in `metadata.invocation-reason`; a User-invoked Skill has no reason.",
  rationale: "Skills are User-invoked by default; model invocation spends the shared listing budget and must be justified (spec section 3.9).",
  fixtures: {
    pass: [
      { note: "User-invoked", files: files() },
      { note: "Model-invoked with a reason", files: files({ ...withMeta({ "invocation-reason": "Other skills load it." }), "disable-model-invocation": false }) },
    ],
    fail: [
      { note: "Model-invoked without a reason", files: files(withFm({ "disable-model-invocation": undefined })) },
      { note: "User-invoked with a reason", files: files(withMeta({ "invocation-reason": "No reason." })) },
    ],
  },
  check(skill) {
    const m = meta(skill);
    if (!skill.frontmatter || !m) return [];
    const reason = m["invocation-reason"];
    if (isModelInvoked(skill) && (typeof reason !== "string" || reason.trim() === ""))
      return [violation("a Model-invoked Skill needs `metadata.invocation-reason` (or set `disable-model-invocation: true`)")];
    if (!isModelInvoked(skill) && reason !== undefined) return [violation("`metadata.invocation-reason` is only for Model-invoked Skills")];
    return [];
  },
});

export const META_005 = defineRule({
  id: "META-005",
  severity: "error",
  profiles: ["claude-code"],
  statement: "`metadata.requires` is a space-separated list of `isakhauge-skills:<name>` references, without duplicates or self-references.",
  rationale: "Cross-skill references are declared so the Linter can check them; metadata values must be strings in the open standard (spec section 4).",
  fixtures: {
    pass: [{ note: "one declared reference", files: files(withMeta({ requires: `${PLUGIN}:fixture-other` })) }],
    fail: [
      { note: "bare name", files: files(withMeta({ requires: "fixture-other" })) },
      { note: "self-reference", files: files(withMeta({ requires: `${PLUGIN}:fixture-skill` })) },
      { note: "duplicate", files: files(withMeta({ requires: `${PLUGIN}:a ${PLUGIN}:a` })) },
    ],
  },
  check(skill) {
    const r = meta(skill)?.requires;
    if (typeof r !== "string") return [];
    const refs = r.trim().split(/\s+/).filter(Boolean);
    const out = [];
    for (const ref of refs) {
      const [plugin, name] = ref.split(":");
      if (plugin !== PLUGIN || !name || !NAME_PATTERN.test(name)) out.push(violation(`\`${ref}\` is not \`${PLUGIN}:<name>\``));
      else if (name === skill.name) out.push(violation("a skill cannot require itself"));
    }
    if (new Set(refs).size !== refs.length) out.push(violation("`metadata.requires` lists a skill twice"));
    return out;
  },
});

export const META_006 = defineRule({
  id: "META-006",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A `scoped` skill's body holds only its deliverable line; a skill with another status has a written body.",
  rationale: "A Skill Brief is a stub SKILL.md: its status must match its body, so a stub never ships (spec section 12.3).",
  fixtures: {
    pass: [
      { note: "scoped stub", files: files(withMeta({ status: "scoped" }), "A fixture.\n") },
      { note: "active with a body", files: files() },
    ],
    fail: [
      { note: "scoped with a full body", files: files(withMeta({ status: "scoped" }), `A fixture.\n\n${VALID_BODY}`) },
      { note: "active with an empty body", files: files(undefined, "\n") },
    ],
  },
  check(skill) {
    const m = meta(skill);
    if (!m || typeof m.status !== "string") return [];
    const lines = skill.body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (m.status === "scoped") return lines.length > 1 ? [violation("a scoped skill's body holds only its deliverable line")] : [];
    return lines.length === 0 ? [violation(`a ${m.status} skill needs a body`)] : [];
  },
});
