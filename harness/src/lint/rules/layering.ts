import { CATALOG_FILE, CATALOG_SKILL, catalogRequires, catalogText } from "../catalog";
import { defineRule, type CorpusViolation } from "../registry";
import { lf } from "../shared";
import type { Skill } from "../skill";
import { type Domain, LAYERS_PATH, TAXONOMY_PATH, type Taxonomy } from "../taxonomy";
import { delegatedBy, files, frontDoor, skillMd, VALID, VALID_METADATA, withFm, type Frontmatter } from "./fixture";
import { declared, PLUGIN, referenced } from "./req";
import { domainOf, fm, homeDoorOf, isFrontDoor, status, violation } from "./util";

/** A fixture Layer Registry: `base` at Layer 0, `mid` and `side` at Layer 1, `top` at Layer 2, and a planned `idea`. */
const LAYERS = `- id: base
  layer: 0
  concern: The foundation.
  status: active
- id: mid
  layer: 1
  concern: The middle.
  status: active
- id: side
  layer: 1
  concern: Beside the middle.
  status: active
- id: top
  layer: 2
  concern: The apex.
  status: active
- id: idea
  layer: 3
  concern: Not built yet.
  status: planned
`;

/** A fixture skill at skills/<name>/: a Front Door when the name has no hyphen, else an Internal Skill. */
function skillAt(name: string, body = "1. Do the job.\n", extra: Frontmatter = {}) {
  const door = name.split("-")[0]!;
  const base = name.includes("-") ? { ...VALID, name, description: `Drafts a part. ${delegatedBy(door)}` } : frontDoor(door);
  const refs = [...body.matchAll(new RegExp(`${PLUGIN}:([a-z0-9-]+)`, "g"))].map((m) => `${PLUGIN}:${m[1]}`);
  const metadata = refs.length > 0 ? { ...VALID_METADATA, requires: [...new Set(refs)].join(" ") } : VALID_METADATA;
  return { [`skills/${name}/SKILL.md`]: skillMd({ ...base, metadata, ...extra }, body) };
}

/** Every Skill Domain's Front Door and one Internal Skill it Delegates to, so other rules stay quiet. */
const PLUGIN_FILES = {
  [LAYERS_PATH]: LAYERS,
  [TAXONOMY_PATH]: "capabilities: {}\nverbs:\n  check: { meaning: measure a part }\n",
  ...skillAt("base", `1. Delegate to \`${PLUGIN}:base-check-part\`.\n`),
  ...skillAt("base-check-part"),
  ...skillAt("mid", `1. Delegate to \`${PLUGIN}:mid-check-part\`.\n`),
  ...skillAt("mid-check-part"),
  ...skillAt("side", "1. Route.\n"),
  ...skillAt("top", "1. Route.\n"),
};

/** A Skill Domain whose id is also a program. */
const GIT_FILES = {
  [LAYERS_PATH]: `${LAYERS}- id: git\n  layer: 1\n  concern: Version control.\n  status: active\n`,
  ...skillAt("git", `1. Delegate to \`${PLUGIN}:git-check-part\`.\n`),
  ...skillAt("git-check-part", "1. Run `git diff`.\n"),
};

/** Delegates to each of these skills, in one step. */
const steps = (...names: string[]) => `1. Delegate to ${names.map((n) => `\`${PLUGIN}:${n}\``).join(" or ")}.\n`;

/** The fixture Plugin where `mid` has an extra Front Door, `annex`, and each of the two holds two Internal Skills. */
const DOORS_FILES = {
  ...PLUGIN_FILES,
  [LAYERS_PATH]: LAYERS.replace("  concern: The middle.\n", "  concern: The middle.\n  doors:\n    - name: annex\n      concern: Beside the main door.\n"),
  ...skillAt("mid", steps("mid-check-part", "mid-check-bolt", "annex")),
  ...skillAt("mid-check-bolt"),
  ...skillAt("annex", steps("annex-check-part", "annex-check-bolt")),
  ...skillAt("annex-check-part", steps("mid-check-part")),
  ...skillAt("annex-check-bolt"),
};

/** The fixture Plugin where `annex` is the old name of `mid`, and leads to it. */
const OLD_DOOR_FILES = (successor: string) => ({
  ...PLUGIN_FILES,
  [LAYERS_PATH]: DOORS_FILES[LAYERS_PATH]!,
  ...skillAt("annex", steps("mid"), { metadata: { ...VALID_METADATA, status: "deprecated", successor, requires: `${PLUGIN}:mid` } }),
});

const successor = (s: Skill) => (fm(s)?.metadata as Record<string, unknown> | undefined)?.successor;

/** Repo files without one skill. */
const without = (files: Record<string, string>, skill: string) => Object.fromEntries(Object.entries(files).filter(([p]) => p !== `skills/${skill}/SKILL.md`));

/** The Front Doors of a Skill Domain that exist as skills, the main one first. */
const doorSkills = (d: Domain, skills: Skill[]) => [d.id, ...d.doors.map((x) => x.name)].flatMap((name) => skills.find((s) => s.name === name) ?? []);

const layerOf = (t: Taxonomy, sd: string) => t.domains.find((d) => d.id === sd)?.layer;

/** Runs a check over every skill's `lucid:<name>` references to skills that exist. */
function eachReference(check: (from: Skill, to: Skill, t: Taxonomy) => string | undefined) {
  return (c: { skills: Skill[]; taxonomy?: Taxonomy }): CorpusViolation[] => {
    const t = c.taxonomy;
    if (!t) return [];
    const byName = new Map(c.skills.map((s) => [s.name, s]));
    const out: CorpusViolation[] = [];
    for (const from of c.skills)
      for (const [name, file] of referenced(from)) {
        const to = byName.get(name);
        const message = to && check(from, to, t);
        if (message) out.push({ skill: from.name, file, message });
      }
    return out;
  };
}

export const FD_001 = defineRule({
  id: "FD-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Every Skill Domain in `layers.yaml` that is not planned or retired has its main Front Door, a skill named with its id, and one Front Door for each name in its `doors`.",
  rationale:
    "Users see only Front Doors, and skills of higher Layers enter a Skill Domain only through them, so its Internal Skills can change behind them (spec section 5.1, ADR 0007). The main one has the id as its name, so each Skill Domain can be started by its id.",
  fixtures: {
    pass: [
      { note: "each active Skill Domain has its Front Door", files: PLUGIN_FILES },
      { note: "a Skill Domain with an extra Front Door", files: DOORS_FILES },
    ],
    fail: [
      { note: "an active Skill Domain without one", files: without(PLUGIN_FILES, "top") },
      { note: "a listed door without its skill", files: without(DOORS_FILES, "annex") },
    ],
  },
  checkCorpus(c) {
    if (c.partial) return [];
    const names = new Set(c.skills.map((s) => s.name));
    return (c.taxonomy?.domains ?? [])
      .filter((d) => d.status === "active")
      .flatMap((d) => [
        ...(names.has(d.id) ? [] : [`Skill Domain \`${d.id}\` has no Front Door; add the skill \`${d.id}\``]),
        ...d.doors.filter((x) => !names.has(x.name)).map((x) => `Skill Domain \`${d.id}\` lists the door \`${x.name}\`, which does not exist; add the skill \`${x.name}\`, or take it out of \`doors\``),
      ])
      .map((message) => ({ skill: "", file: LAYERS_PATH, message }));
  },
});

export const FD_002 = defineRule({
  id: "FD-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A Front Door sets none of `disable-model-invocation: true`, `user-invocable: false` or `context: fork`.",
  rationale:
    "A user starts a Front Door, so it stays in the menu; skills of higher Layers Delegate to it, which `disable-model-invocation` would block; and it may ask the user to clarify, which a forked subagent cannot (ADR 0007).",
  fixtures: {
    pass: [{ note: "none set", files: files(frontDoor("fixture")) }],
    fail: [
      { note: "disable-model-invocation", files: files({ ...frontDoor("fixture"), "disable-model-invocation": true }) },
      { note: "user-invocable: false", files: files({ ...frontDoor("fixture"), "user-invocable": false }) },
      { note: "context: fork", files: files({ ...frontDoor("fixture"), context: "fork" }) },
    ],
  },
  check(skill) {
    const f = fm(skill);
    if (!f || !isFrontDoor(skill)) return [];
    const out = [];
    if (f["disable-model-invocation"] === true) out.push(violation("a Front Door does not set `disable-model-invocation: true`: it blocks Delegation from higher Layers"));
    if (f["user-invocable"] === false) out.push(violation("a Front Door does not set `user-invocable: false`: users start it"));
    if (f.context === "fork") out.push(violation("a Front Door does not set `context: fork`: a forked subagent cannot ask the user to clarify"));
    return out;
  },
});

export const FD_004 = defineRule({
  id: "FD-004",
  severity: "error",
  profiles: ["claude-code"],
  statement: "In a Skill Domain with an extra Front Door, the main one has each active extra one in its `metadata.requires`, and no other skill of the Skill Domain names one of its Front Doors, except a deprecated Front Door that names its successor.",
  rationale:
    "A user who starts the main Front Door must reach everything the Skill Domain does. The other skills name the Internal Skill they need, which saves loading a Front Door and keeps cycles out of `metadata.requires` (REQ-002). A renamed Front Door leaves its old command behind for one Release, and all that it does is to lead to the new one (ADR 0029).",
  fixtures: {
    pass: [
      { note: "the main Front Door Delegates to the extra one", files: DOORS_FILES },
      { note: "an extra Front Door that is not active yet", files: { ...DOORS_FILES, ...skillAt("mid", steps("mid-check-part", "mid-check-bolt")), ...skillAt("annex", steps("annex-check-part", "annex-check-bolt"), { metadata: { ...VALID_METADATA, status: "scoped", requires: `${PLUGIN}:annex-check-part ${PLUGIN}:annex-check-bolt` } }) } },
      { note: "a deprecated extra one that leads to its successor", files: OLD_DOOR_FILES("mid") },
    ],
    fail: [
      { note: "the main Front Door leaves the extra one out", files: { ...without(DOORS_FILES, "mid"), ...skillAt("mid", steps("mid-check-part", "mid-check-bolt")) } },
      { note: "the extra Front Door names the main one", files: { ...DOORS_FILES, ...skillAt("annex", steps("annex-check-part", "annex-check-bolt", "mid")) } },
      { note: "a deprecated extra one that names a Front Door which is not its successor", files: OLD_DOOR_FILES("none") },
      { note: "an Internal Skill names a Front Door of its Skill Domain", files: { ...DOORS_FILES, ...skillAt("annex-check-bolt", steps("mid")) } },
    ],
  },
  checkCorpus(c) {
    if (c.partial) return [];
    const out: CorpusViolation[] = [];
    for (const d of (c.taxonomy?.domains ?? []).filter((x) => x.doors.length > 0)) {
      const doors = doorSkills(d, c.skills);
      for (const s of c.skills.filter((x) => domainOf(x, c.taxonomy) === d.id)) {
        const names = new Map([...declared(s).map((n) => [n, "SKILL.md"] as const), ...referenced(s)]);
        for (const door of doors.filter((x) => x !== s)) {
          if (s.name !== d.id && names.has(door.name) && !(status(s) === "deprecated" && successor(s) === door.name))
            out.push({ skill: s.name, file: names.get(door.name)!, message: `names \`${PLUGIN}:${door.name}\`, a Front Door of its own Skill Domain; name the Internal Skill it needs` });
          if (s.name === d.id && status(door) === "active" && !declared(s).includes(door.name))
            out.push({ skill: s.name, file: "SKILL.md", message: `does not Delegate to \`${PLUGIN}:${door.name}\`, an extra Front Door of its Skill Domain; add a row for it, and name it in \`metadata.requires\`` });
        }
      }
    }
    return out;
  },
});

const MIN_DOOR_SKILLS = 2;

export const FD_005 = defineRule({
  id: "FD-005",
  severity: "error",
  profiles: ["claude-code"],
  statement: `In a Skill Domain with an active extra Front Door, each active Front Door has at least ${MIN_DOOR_SKILLS} active Internal Skills whose names start with it.`,
  rationale: "A Front Door costs room in the skill listing and one more command to choose from; one with a single skill behind it does not earn that, and its skill fits behind another Front Door.",
  fixtures: {
    pass: [
      { note: "two Internal Skills behind each", files: DOORS_FILES },
      { note: "a Skill Domain with one Front Door may have one Internal Skill", files: PLUGIN_FILES },
    ],
    fail: [
      { note: "one Internal Skill behind the extra Front Door", files: { ...without(without(DOORS_FILES, "annex-check-bolt"), "annex"), ...skillAt("annex", steps("annex-check-part")) } },
      { note: "one Internal Skill behind the main Front Door", files: { ...without(DOORS_FILES, "mid-check-bolt"), ...skillAt("mid", steps("mid-check-part", "annex")) } },
    ],
  },
  checkCorpus(c) {
    if (c.partial) return [];
    return (c.taxonomy?.domains ?? []).flatMap((d) => {
      const doors = doorSkills(d, c.skills).filter((s) => status(s) === "active");
      if (!doors.some((s) => s.name !== d.id)) return [];
      return doors.flatMap((door) => {
        const n = c.skills.filter((s) => !isFrontDoor(s) && homeDoorOf(s) === door.name && status(s) === "active").length;
        return n >= MIN_DOOR_SKILLS ? [] : [{ skill: door.name, file: "SKILL.md", message: `has ${n} active Internal Skill(s); a Front Door of a Skill Domain with several has at least ${MIN_DOOR_SKILLS}` }];
      });
    });
  },
});

export const INT_001 = defineRule({
  id: "INT-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "An Internal Skill sets `user-invocable: false` and does not set `disable-model-invocation: true`.",
  rationale:
    "Users reach an Internal Skill only through its Front Door, so it stays out of the menu; `disable-model-invocation` would block the Skill tool, and with it Delegation (ADR 0007).",
  fixtures: {
    pass: [
      { note: "user-invocable: false", files: files() },
      { note: "Front Doors are exempt", files: files(frontDoor("fixture")) },
    ],
    fail: [
      { note: "user-invocable not set", files: files(withFm({ "user-invocable": undefined })) },
      { note: "disable-model-invocation", files: files(withFm({ "disable-model-invocation": true })) },
    ],
  },
  check(skill) {
    const f = fm(skill);
    if (!f || isFrontDoor(skill)) return [];
    const out = [];
    if (f["user-invocable"] !== false) out.push(violation("an Internal Skill sets `user-invocable: false`"));
    if (f["disable-model-invocation"] === true) out.push(violation("an Internal Skill does not set `disable-model-invocation: true`: it blocks Delegation"));
    return out;
  },
});

export const INT_002 = defineRule({
  id: "INT-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "An active Internal Skill is Delegated to by at least one skill of its own Skill Domain, which names it as `lucid:<name>`.",
  rationale: "Nothing else may reach an Internal Skill (DL-001), so one that no skill of its Skill Domain names is dead and is retired (spec section 5.1).",
  fixtures: {
    pass: [{ note: "its Front Door Delegates to it", files: PLUGIN_FILES }],
    fail: [{ note: "nothing names it", files: { ...PLUGIN_FILES, ...skillAt("base-draft-part") } }],
  },
  checkCorpus(c) {
    if (c.partial) return [];
    const named = new Map<string, Set<string>>(); // target -> Skill Domains that name it
    for (const s of c.skills) for (const name of referenced(s).keys()) named.set(name, new Set([...(named.get(name) ?? []), domainOf(s, c.taxonomy)]));
    return c.skills
      .filter((s) => s.frontmatter && !isFrontDoor(s) && status(s) === "active" && !named.get(s.name)?.has(domainOf(s, c.taxonomy)))
      .map((s) => ({ skill: s.name, file: "SKILL.md", message: `no skill of \`${domainOf(s, c.taxonomy)}\` Delegates to it; name it as \`${PLUGIN}:${s.name}\` in its Front Door, or retire it` }));
  },
});

export const INT_003 = defineRule({
  id: "INT-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: "An active Internal Skill is in the `metadata.requires` of exactly one Front Door of its Skill Domain, the one its name starts with.",
  rationale: "One home for each Internal Skill lets its name and description tell where users reach it, and keeps two Front Doors from claiming one job.",
  fixtures: {
    pass: [
      { note: "its own Front Door has it", files: PLUGIN_FILES },
      { note: "each of two Front Doors has its own", files: DOORS_FILES },
    ],
    fail: [
      { note: "its Front Door does not have it", files: { ...PLUGIN_FILES, ...skillAt("base-check-part", steps("base-check-bolt")), ...skillAt("base-check-bolt") } },
      { note: "another Front Door of its Skill Domain has it too", files: { ...DOORS_FILES, ...skillAt("annex", steps("annex-check-part", "annex-check-bolt", "mid-check-part")) } },
    ],
  },
  checkCorpus(c) {
    if (c.partial) return [];
    const out: CorpusViolation[] = [];
    for (const d of c.taxonomy?.domains ?? []) {
      const doors = doorSkills(d, c.skills);
      for (const s of c.skills.filter((x) => x.frontmatter && !isFrontDoor(x) && status(x) === "active" && domainOf(x, c.taxonomy) === d.id)) {
        const home = homeDoorOf(s);
        for (const door of doors) {
          const has = declared(door).includes(s.name);
          if (door.name === home && !has) out.push({ skill: s.name, file: "SKILL.md", message: `its Front Door \`${PLUGIN}:${home}\` does not have it in \`metadata.requires\`` });
          if (door.name !== home && has) out.push({ skill: s.name, file: "SKILL.md", message: `\`${PLUGIN}:${door.name}\` has it in \`metadata.requires\` too; only its own Front Door, \`${PLUGIN}:${home}\`, Delegates to it` });
        }
      }
    }
    return out;
  },
});

export const DL_001 = defineRule({
  id: "DL-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A skill never References or Delegates to an Internal Skill of another Skill Domain; cross-Skill-Domain work enters through a Front Door of that Skill Domain.",
  rationale: "A Skill Domain's Front Doors are its public interface, so its Internal Skills can be split, merged or renamed without touching other Skill Domains (ADR 0008).",
  fixtures: {
    pass: [
      { note: "the other Skill Domain's Front Door", files: { ...PLUGIN_FILES, ...skillAt("top", `1. Delegate to \`${PLUGIN}:mid\`.\n`) } },
      { note: "an extra Front Door, and an Internal Skill behind the other door of the same Skill Domain", files: { ...DOORS_FILES, ...skillAt("top", steps("annex")) } },
    ],
    fail: [{ note: "another Skill Domain's Internal Skill", files: { ...PLUGIN_FILES, ...skillAt("top", `1. Delegate to \`${PLUGIN}:mid-check-part\`.\n`) } }],
  },
  checkCorpus: eachReference((from, to, t) =>
    domainOf(from, t) !== domainOf(to, t) && !isFrontDoor(to)
      ? `references \`${PLUGIN}:${to.name}\`, an Internal Skill of \`${domainOf(to, t)}\`; go through \`${PLUGIN}:${homeDoorOf(to)}\``
      : undefined,
  ),
});

export const DL_002 = defineRule({
  id: "DL-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A skill References or Delegates to another Skill Domain only when that Skill Domain's Layer is lower than its own.",
  rationale:
    "Dependencies point downward. With no same-Layer or upward link, the Layers are a topological order of the Delegation graph: no cycle can form, and each link is checked by comparing two numbers (ADR 0008).",
  fixtures: {
    pass: [{ note: "a lower Layer", files: { ...PLUGIN_FILES, ...skillAt("top", `1. Delegate to \`${PLUGIN}:mid\`.\n`) } }],
    fail: [
      { note: "the same Layer", files: { ...PLUGIN_FILES, ...skillAt("side", `1. Delegate to \`${PLUGIN}:mid\`.\n`) } },
      { note: "an extra Front Door on a higher Layer", files: { ...DOORS_FILES, ...skillAt("base", steps("base-check-part", "annex")) } },
      { note: "a higher Layer", files: { ...PLUGIN_FILES, ...skillAt("base", `1. Delegate to \`${PLUGIN}:base-check-part\`, then \`${PLUGIN}:top\`.\n`) } },
    ],
  },
  checkCorpus: eachReference((from, to, t) => {
    const [a, b] = [domainOf(from, t), domainOf(to, t)];
    const [la, lb] = [layerOf(t, a), layerOf(t, b)];
    if (a === b || la === undefined || lb === undefined || lb < la) return undefined;
    return `references \`${PLUGIN}:${to.name}\` at Layer ${lb}, not below its own Layer ${la}; move one of the two Skill Domains to another Layer`;
  }),
});

/** Backticked spans and slash commands in a skill's prose: where a bare skill name would be a reference. */
const CODE_SPAN = /`([^`\n]+)`/g;
const SLASH = /(?<![\w:./-])\/([a-z0-9]+(?:-[a-z0-9]+)*)(?![\w/-])/g;

/** Skill names that are also a program: `git diff` in a code span is a shell command, and `git` alone is still a bare name. */
const PROGRAMS = new Set(["git"]);

export const DL_003 = defineRule({
  id: "DL-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A skill names another skill of the Plugin by its Qualified Name, `lucid:<name>`, never by the bare name. A shell command such as `git diff` is not a name.",
  rationale: "A bare name such as `git` can collide with skills of other plugins or the user's own; the Qualified Name is unambiguous, and it is what the Linter checks (ADR 0008).",
  fixtures: {
    pass: [
      { note: "Qualified Names", files: PLUGIN_FILES },
      { note: "a shell command whose program shares a skill's name", files: { ...PLUGIN_FILES, ...GIT_FILES } },
    ],
    fail: [
      { note: "a bare name in code", files: { ...PLUGIN_FILES, ...skillAt("top", "1. Delegate to `mid`.\n") } },
      { note: "a bare slash command", files: { ...PLUGIN_FILES, ...skillAt("top", "1. Run /mid on it.\n") } },
      { note: "a bare name that is also a program", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Delegate to `git`.\n") } },
    ],
  },
  checkCorpus(c) {
    const names = new Set(c.skills.map((s) => s.name));
    const out: CorpusViolation[] = [];
    for (const s of c.skills) {
      const texts: [string, string][] = [["SKILL.md", s.body], ...[...s.files].filter(([p]) => p !== "SKILL.md" && p.endsWith(".md") && !p.startsWith("evals/"))];
      for (const [file, text] of texts) {
        const bare = new Set<string>();
        for (const m of text.matchAll(CODE_SPAN)) {
          const [first, ...args] = m[1]!.trim().split(/\s+/);
          const token = first!.replace(/^\//, "");
          if (PROGRAMS.has(first!) && args.length > 0) continue;
          if (names.has(token)) bare.add(token);
        }
        for (const m of text.replace(CODE_SPAN, "").matchAll(SLASH)) if (names.has(m[1]!)) bare.add(m[1]!);
        bare.delete(s.name);
        for (const name of bare) out.push({ skill: s.name, file, message: `names \`${name}\` bare; write \`${PLUGIN}:${name}\`` });
      }
    }
    return out;
  },
});

/** Programs that only the git Skill Domain runs: git itself, and the tools of its hosts. */
const GIT_PROGRAMS = new Set(["git", "gh", "glab"]);
const GIT_DOMAIN = "git";

/** The commands of the lines inside fenced code blocks: each part of a line that a shell would run on its own. */
function fencedCommands(text: string): string[] {
  const out: string[] = [];
  let fence: string | undefined;
  for (const raw of text.split(/\r?\n/)) {
    // A fence may sit in a list item or a quote.
    const line = raw.replace(/^[\s>]*/, "");
    const mark = /^(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence === undefined) {
      if (mark && !(mark[1]!.startsWith("`") && mark[2]!.includes("`"))) fence = mark[1];
    } else if (mark && mark[1]!.startsWith(fence) && mark[2]!.trim() === "") fence = undefined;
    else if (!line.startsWith("#")) out.push(...line.replace(/^\$\s+/, "").split(/&&|\|\|?|;|\$\(/).map((c) => c.trim()));
  }
  return out;
}

export const DL_004 = defineRule({
  id: "DL-004",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Only skills of the `git` Skill Domain give a git command, or one of a git host's tool, in inline code or in a fenced code block; every other skill Delegates to `lucid:git`.",
  rationale:
    "Git work that is written down in one place follows one set of safety rules: no lost work, no forced push, no skipped hook. A copy in another Skill Domain would drift from them (ADR 0010).",
  fixtures: {
    pass: [
      { note: "a git command in the git Skill Domain", files: { ...PLUGIN_FILES, ...GIT_FILES } },
      { note: "another skill that Delegates", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", `1. Delegate to \`${PLUGIN}:git\`.\n`) } },
      { note: "a fenced code block with no git command", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run this:\n\n```sh\n# git is not needed\nbun test\n```\n") } },
    ],
    fail: [
      { note: "a git command in a fenced code block", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run this:\n\n   ```sh\n   git push --force\n   ```\n") } },
      { note: "a git command after another in a fenced line", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run this:\n\n~~~\n$ cd repo && git commit -am wip\n~~~\n") } },
      { note: "a git command in another Skill Domain", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run `git log --name-only`.\n") } },
      { note: "a command of a host's tool", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run `gh pr create`.\n") } },
    ],
  },
  checkCorpus(c) {
    const out: CorpusViolation[] = [];
    for (const s of c.skills) {
      if (domainOf(s, c.taxonomy) === GIT_DOMAIN) continue;
      const texts: [string, string][] = [["SKILL.md", s.body], ...[...s.files].filter(([p]) => p !== "SKILL.md" && p.endsWith(".md") && !p.startsWith("evals/"))];
      for (const [file, text] of texts)
        for (const command of [...[...text.matchAll(CODE_SPAN)].map((m) => m[1]!), ...fencedCommands(text)]) {
          const [first, ...args] = command.trim().split(/\s+/);
          if (GIT_PROGRAMS.has(first!) && args.length > 0) out.push({ skill: s.name, file, message: `gives the command \`${command}\`; Delegate to \`${PLUGIN}:${GIT_DOMAIN}\`` });
        }
    }
    return out;
  },
});

export const FD_003 = defineRule({
  id: "FD-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: `\`${CATALOG_SKILL}/${CATALOG_FILE}\` lists every active Front Door but ask's own, as \`harness catalog\` writes it, and the skill's \`metadata.requires\` names each of them.`,
  rationale:
    "The skill listing drops rarely used descriptions when it runs over budget, so the ask Skill Domain reads its own generated copy; a hand edit or a stale copy would suggest Front Doors that no longer match (ADR 0008).",
  fixtures: {
    pass: [
      { note: "no catalog skill", files: PLUGIN_FILES },
      { note: "an up-to-date catalog", files: withCatalog(PLUGIN_FILES, true) },
      { note: "an up-to-date catalog in a CRLF checkout", files: withCrlfCatalog(PLUGIN_FILES) },
    ],
    fail: [{ note: "a stale catalog", files: withCatalog(PLUGIN_FILES, false) }],
  },
  checkCorpus(c) {
    const skill = c.skills.find((s) => s.name === CATALOG_SKILL);
    if (!skill) return [];
    const out: CorpusViolation[] = [];
    if (lf(skill.files.get(CATALOG_FILE) ?? "") !== catalogText(c.skills)) out.push({ skill: CATALOG_SKILL, file: CATALOG_FILE, message: "the Front Door catalog is stale or edited by hand; run `harness catalog`" });
    const has = new Set(String((fm(skill)?.metadata as Record<string, unknown> | undefined)?.requires ?? "").split(/\s+/));
    const missing = catalogRequires(c.skills).split(" ").filter((r) => r !== "" && !has.has(r));
    if (missing.length > 0) out.push({ skill: CATALOG_SKILL, file: "SKILL.md", message: `\`metadata.requires\` misses ${missing.join(", ")}; run \`harness catalog\`` });
    return out;
  },
});

/** The fixture Plugin with an ask Skill Domain whose catalog is current or stale. */
function withCatalog(base: Record<string, string>, current: boolean): Record<string, string> {
  const doors = ["base", "mid", "side", "top"];
  const corpusSkills = doors.map((d) => ({ name: d, frontmatter: { ...frontDoor(d), metadata: { ...VALID_METADATA, status: "active" } }, files: new Map(), body: "" }));
  const text = catalogText(corpusSkills as unknown as Skill[]);
  const requires = doors.map((d) => `${PLUGIN}:${d}`).join(" ");
  return {
    ...base,
    [LAYERS_PATH]: `${base[LAYERS_PATH]}- id: ask\n  layer: 9\n  concern: Suggests.\n  status: active\n`,
    ...skillAt("ask", `1. Delegate to \`${PLUGIN}:${CATALOG_SKILL}\`.\n`),
    [`skills/${CATALOG_SKILL}/SKILL.md`]: skillMd({ ...VALID, name: CATALOG_SKILL, description: `Suggests skills. ${delegatedBy("ask")}`, metadata: { ...VALID_METADATA, requires } }, "1. Read the catalog.\n"),
    [`skills/${CATALOG_SKILL}/${CATALOG_FILE}`]: current ? text : text.replace("- `lucid:top`", "- `lucid:gone`"),
  };
}

/** The current catalog as a Windows checkout holds it. */
function withCrlfCatalog(base: Record<string, string>): Record<string, string> {
  const files = withCatalog(base, true);
  const path = `skills/${CATALOG_SKILL}/${CATALOG_FILE}`;
  return { ...files, [path]: files[path]!.replace(/\n/g, "\r\n") };
}
