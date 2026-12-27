import { locate } from "../corpus";
import { defineRule, type CorpusViolation } from "../registry";
import { skillMd, VALID } from "./fixture";

const FLAG = "--cwd=/";

/** What a user gets, and the Harness, whose hook runs at the end of every session. Tests and Evals start nothing for a user. */
const isShipped = (path: string, skillPrefix: string) =>
  (path.startsWith(skillPrefix) || path.startsWith(skillPrefix.replace(/skills\/$/, "hooks/")) || path.startsWith("shared/") || path.startsWith("harness/src/")) &&
  /\.(?:md|sh|json|[cm]?[jt]sx?)$/.test(path) &&
  !/\/evals\/|\.test\.[jt]sx?$/.test(path) &&
  // The fixtures of the rules hold wrong commands on purpose.
  !path.startsWith("harness/src/lint/rules/");

/** `bun`, its flags, and then a quoted text or a value, which is a path, or the code of `-e`. */
const COMMAND = /(?<![\w./-])bun((?:[ \t]+(?:run|--?[\w-]+(?:=[^\s`'"]*)?))*)[ \t]+(?:"[^"\n]|'[^'\n]|\$\{)/g;
/** The same with the bare name of a script. In a script that is only a text about a command. A `*` stands in a permission, not in a command. */
const NAMED = /(?<![\w./-])bun((?:[ \t]+(?:run|--?[\w-]+(?:=[^\s`'"]*)?))*)[ \t]+[^\s`'"*$-][^\s`'"*]*\.[cm]?[jt]sx?\b/g;
/** The path of the running Bun inside a command that a script builds, such as `${quote(process.execPath)} -e`. */
const BUILT = /process\.execPath\)*\}["']?[ \t]+(\S+)/g;
/** A list of arguments: `[process.execPath, "x.ts"]`, `spawn("bun", ["x.ts"])`. */
const LIST = /(?:process\.execPath|(["'`])bun\1)\s*,\s*(?:\[\s*)?([^\s,[\]]+)/g;

/** The Bun starts in a text that lack the flag, each as the words that start it. */
export function unprotected(text: string, isScript: boolean): string[] {
  const lacks = (words: string | undefined) => !(words ?? "").split(/[\s"'`]+/).includes(FLAG);
  return [
    ...[...text.matchAll(COMMAND), ...(isScript ? [] : text.matchAll(NAMED))].filter((m) => lacks(m[1])),
    ...[...text.matchAll(BUILT)].filter((m) => lacks(m[1])),
    ...[...text.matchAll(LIST)].filter((m) => lacks(m[2])),
  ].map((m) => m[0].replace(/\s+/g, " "));
}

const skillAt = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries({ "SKILL.md": skillMd({ ...VALID, name: "a-skill" }), ...files }).map(([path, text]) => [`skills/a-skill/${path}`, text]));
const step = (command: string) => ({ "SKILL.md": skillMd({ ...VALID, name: "a-skill" }, `1. Run it: \`${command}\`. Done when it ends.\n`) });

export const RUN_001 = defineRule({
  id: "RUN-001",
  severity: "warning",
  promotesIn: "0.15.0",
  profiles: ["claude-code", "portable"],
  statement: `Every command that starts a script with Bun, in a skill, a hook, a Shared File or the Harness, has the flag \`${FLAG}\` right after \`bun\`. The script gets the folders that it needs as full paths.`,
  rationale:
    "Bun first runs the code that a `bunfig.toml` in the working folder names, and reads its `.env`. A skill and a hook start in the folder of any project, so without the flag a project, or a prototype that wrote such a file, runs code that nobody agreed to.",
  fixtures: {
    pass: [
      { note: "a command in a skill", files: skillAt(step('bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/x.ts" "<full path of the folder>"')) },
      { note: "a script that starts another one", files: skillAt({ "scripts/x.ts": 'Bun.spawn([process.execPath, "--cwd=/", join(HERE, "y.ts")])\n' }) },
      { note: "a command that runs a script of the project on purpose", files: skillAt(step("bun run test")) },
      { note: "a request in an Eval", files: skillAt({ "evals/trigger/one/prompt.md": "run bun x.ts for me\n" }) },
    ],
    fail: [
      { note: "a command in a skill", files: skillAt(step('bun "${CLAUDE_SKILL_DIR}/scripts/x.ts"')) },
      { note: "a script that starts another one", files: skillAt({ "scripts/x.ts": 'Bun.spawn([process.execPath, join(HERE, "y.ts")])\n' }) },
      { note: "a hook of the Harness", files: { "harness/src/hook.ts": 'export const command = (cli: string) => `bun "${cli}" import`;\n' } },
      { note: "the flag after the script, where Bun does not read it", files: skillAt(step("bun x.ts --cwd=/")) },
    ],
  },
  checkCorpus(c) {
    const out: CorpusViolation[] = [];
    for (const [path, text] of c.files) {
      if (!isShipped(path, c.skillPrefix)) continue;
      for (const words of unprotected(text, !/\.(?:md|sh)$/.test(path))) out.push({ ...locate(c, path), message: `\`${words}\` starts Bun without \`${FLAG}\`, so code of the user's project can run first` });
    }
    return out;
  },
});
