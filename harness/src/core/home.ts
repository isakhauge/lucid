import { lstatSync, mkdirSync, realpathSync, renameSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** The data folder, or the variables that move it, are not as they should be. The CLI prints the message without a stack trace. */
export class HomeError extends Error {}

/** Where the data belongs. */
export const newHome = () => join(homedir(), ".lucid", "harness");

/** Where the data was before `harness store move`. Nothing may create this folder. */
export const oldHome = () => join(homedir(), ".skills-harness");

/** `LUCID_HARNESS_<name>`, or the older `SKILLS_HARNESS_<name>`. An empty value counts as not set. */
export function harnessVar(name: "HOME" | "TRANSCRIPTS" | "DENYLIST"): string | undefined {
  const [current, older] = [`LUCID_HARNESS_${name}`, `SKILLS_HARNESS_${name}`];
  const [a, b] = [process.env[current], process.env[older]];
  if (a && b && a !== b) throw new HomeError(`${current} and ${older} are both set, to different values. Unset ${older}.`);
  return a || b || undefined;
}

/** Set for every session that the Harness starts. The SessionEnd hook can run an older checkout, which knows only the older name. */
export const NO_HOOK_ENV = { LUCID_HARNESS_NO_HOOK: "1", SKILLS_HARNESS_NO_HOOK: "1" };

/** True inside a session that the Harness started. */
export const noHook = () => Object.keys(NO_HOOK_ENV).some((name) => process.env[name]);

const isMissing = (err: unknown) => ["ENOENT", "ENOTDIR"].includes((err as { code?: string }).code ?? "");

/** The folder that a path leads to, or undefined when nothing is there. A link that leads nowhere is an error. */
function real(path: string): string | undefined {
  let link = false;
  try {
    link = lstatSync(path).isSymbolicLink();
    return realpathSync(path);
  } catch (err) {
    if (!isMissing(err)) throw err;
    if (link) throw new HomeError(`The Harness's data folder is missing: ${path} is a link to a folder that is gone. Put the folder back, or delete the link to start empty.`);
    return undefined;
  }
}

/** `linked`: the data has moved, and the old place leads to it. `elsewhere`: the old place is the user's own link to some other folder. */
type HomeState = "none" | "new" | "linked" | "old" | "elsewhere";

function homeState(): HomeState {
  // The new place first: a move that happens between the two looks then never shows two folders.
  const before = real(newHome());
  const old = real(oldHome());
  if (old === undefined) return before === undefined ? "none" : "new";
  const now = before ?? real(newHome());
  if (now === old) return "linked";
  if (now === undefined) return lstatSync(oldHome()).isSymbolicLink() ? "elsewhere" : "old";
  throw new HomeError(
    [
      `The Harness has two data folders, ${newHome()} and ${oldHome()}, so it reads and writes neither.`,
      `1. Rename ${oldHome()}, for example to ${oldHome()}-extra.`,
      `2. If it holds a denylist.txt, copy its terms into the one in ${newHome()}.`,
      "3. Run `bun run harness store move`, which puts a link at the old place.",
      "4. Run `bun run harness store import`, which reads the sessions again whose transcripts still exist.",
    ].join("\n"),
  );
}

/** The folder of the Store, its backups, the denylist and the models: the new one, or the old one until `harness store move` has moved it. */
export function dataFolder(): string {
  const state = homeState();
  return state === "old" || state === "elsewhere" ? oldHome() : newHome();
}

/** True when `harness store move` would move the data. */
export const canMove = () => !harnessVar("HOME") && homeState() === "old";

/** Puts a link to the new folder at the old place, so older checkouts still find the data. A junction needs no administrator rights on Windows. */
const linkOldHome = () => symlinkSync(newHome(), oldHome(), "junction");

const reason = (err: unknown) => ((err as { code?: string }).code === "EXDEV" ? `${dirname(newHome())} is on another disk` : (err as Error).message);

/**
 * Moves the old data folder to the new place with one rename, and links the old place to it. Running it
 * again is safe, and adds a missing link. `release` gets the old folder, and throws while another process
 * uses the Store. `link` is replaced in tests only.
 */
export function moveHome(release: (folder: string) => void, link = linkOldHome): "moved" | "link added" | "already moved" | "no data" {
  if (harnessVar("HOME")) throw new HomeError("Nothing was moved: LUCID_HARNESS_HOME or SKILLS_HARNESS_HOME names the folder of the Store. Unset it, then run this again.");
  const state = homeState();
  if (state === "none") return "no data";
  if (state === "linked") return "already moved";
  if (state === "elsewhere") throw new HomeError(`Nothing was moved: ${oldHome()} is a link to ${real(oldHome())}.`);
  let renamed = false;
  try {
    if (state === "old") {
      release(oldHome());
      mkdirSync(dirname(newHome()), { recursive: true });
      renameSync(oldHome(), newHome());
      renamed = true;
    }
    link();
  } catch (err) {
    // Another `store move` at the same moment may have done this step first.
    if (homeState() === "linked") return "moved";
    if (state === "new") throw new HomeError(`The data is in ${newHome()}, but the link at ${oldHome()} could not be made: ${reason(err)}.`);
    if (renamed)
      try {
        renameSync(newHome(), oldHome());
      } catch (back) {
        throw new HomeError(`The data is now in ${newHome()}, but the link at ${oldHome()} could not be made: ${reason(err)}. Moving the folder back failed too: ${reason(back)}. Run this again to add the link.`);
      }
    throw new HomeError(`Nothing was moved: ${renamed ? `the link at ${oldHome()} could not be made: ` : ""}${reason(err)}. The data is in ${dataFolder()}.`);
  }
  return state === "old" ? "moved" : "link added";
}
