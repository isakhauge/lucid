import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, SKILLS_DIR } from "../src/core/paths";

/** The skills whose result is complete in the reply. They save it only for a reason. Plans, tickets, research and expeditions are always saved. */
const FOR_A_REASON = ["authoring-check-skill", "building-inspect-changes", "inquiry-diagnose-bug", "inquiry-explore-codebase", "inquiry-extract-concepts", "planning-weigh-options", "thinking-critique-idea", "thinking-decompose-problem", "thinking-premortem-plan"];
/** Those that make a new result from the request alone, and resume nothing. */
const RESUMES_NOTHING = ["authoring-check-skill", "building-inspect-changes", "planning-weigh-options", "thinking-critique-idea", "thinking-decompose-problem", "thinking-premortem-plan"];

/** A CRLF checkout, as on Windows, counts as LF. */
const read = (...path: string[]) => readFileSync(join(...path), "utf8").replaceAll("\r\n", "\n");
const names = [...new Bun.Glob("*/SKILL.md").scanSync(SKILLS_DIR)].map((path) => path.replaceAll("\\", "/").split("/")[0]!).sort();
const withText = (text: string) => names.filter((name) => read(SKILLS_DIR, name, "SKILL.md").includes(text));

const rule = read(REPO_ROOT, "shared", "references", "body-template.md").split("## Saving a result")[1]?.match(/^- Save the result only .*$/m)?.[0] ?? "";

test("the rule on saving names each reason, and how to save later without the work", () => {
  for (const part of ["open in this session or named in the request", "asks to save", "goes on later or goes to someone else", "stops unfinished", "another skill needs the file", "helper agents were used", `"Say 'save this' to keep it."`, "none of the work again"]) expect(rule).toContain(part);
});

test("these skills hold the rule word for word, and no skill refers to it without having it", () => {
  expect(withText(`\n${rule}\n`)).toEqual(FOR_A_REASON);
  expect(withText("when the rule on saving below asks for it")).toEqual(FOR_A_REASON);
});

test("a skill that saves only for a reason also looks for saved work only for one", () => {
  const looks = "If a Mission for this work is open in this session, or the request names one or goes on with earlier work, Delegate to `lucid:workspace` to resume it";
  // The review looks in the Mission for the spec.
  expect(withText(looks)).toEqual(FOR_A_REASON.filter((name) => !RESUMES_NOTHING.includes(name)));
});
