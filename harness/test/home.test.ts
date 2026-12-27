import { afterAll, describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { closeSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, parse } from "node:path";
import { REPO_ROOT } from "../src/core/paths";
import { closeStore, getMeta, openStore, setMeta } from "../src/store/db";
import { passProblem } from "../src/store/nightly";
import { homeEnv } from "./fixtures/home";

const SRC = join(import.meta.dir, "..", "src");
const CLI = join(SRC, "cli.ts");
const WINDOWS = process.platform === "win32";
// Each test starts several processes, and one waits 5 seconds for the Store.
const SLOW = 60_000;

const tmp = mkdtempSync(join(tmpdir(), "harness-home-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** A temporary home folder. No test may touch the real one. */
function home() {
  const root = mkdtempSync(join(tmp, "home-"));
  const at = { root, old: join(root, ".skills-harness"), new: join(root, ".lucid", "harness") };
  const spawn = (cmd: string[], extra: Record<string, string> = {}) => {
    const r = Bun.spawnSync(cmd, { env: homeEnv(root, extra) });
    return { code: r.exitCode, out: `${r.stdout}${r.stderr}`.trim() };
  };
  return {
    ...at,
    spawn,
    cli: (...args: string[]) => spawn(["bun", CLI, ...args]),
    /** Runs code with `h` (core/home.ts), `p` (privacy.ts) and `d` (db.ts) loaded; an error gives its message. */
    js: (code: string, extra: Record<string, string> = {}) =>
      spawn(
        ["bun", "-e", `const [h, p, d, i] = await Promise.all(${JSON.stringify(["core/home.ts", "lint/privacy.ts", "store/db.ts", "store/import.ts"].map((f) => join(SRC, f)))}.map((f) => import(f)));
          try { ${code} } catch (e) { console.log("error: " + e.message); }`],
        extra,
      ).out,
  };
}

/** Fills a data folder with a denylist of two terms and a Store that holds one marked row. */
function fill(folder: string, mark = "row"): void {
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "denylist.txt"), "# names\nzanzibarco\nquartzco\n");
  const db = openStore(join(folder, "store.sqlite"));
  setMeta(db, mark, "kept");
  closeStore(db);
}

/** The marks in the Store of a folder, read as any checkout reads it. */
function marks(folder: string): string[] {
  const db = new Database(join(folder, "store.sqlite"), { readonly: true });
  try {
    return (db.query("SELECT key FROM meta ORDER BY key").all() as { key: string }[]).map((r) => r.key);
  } finally {
    db.close();
  }
}

/**
 * Reads the Store while another process may be writing to it. SQLite refuses a reader at once with SQLITE_BUSY while that
 * process closes the Store, and it can do so at any statement. So this starts again from the opening, until `end`.
 */
function readWhenFree<T>(path: string, end: number, read: (db: Database) => T): T {
  for (; ; Bun.sleepSync(20)) {
    let db: Database | undefined;
    try {
      db = new Database(path, { readonly: true });
      return read(db);
    } catch (err) {
      if (!String((err as { code?: string }).code).startsWith("SQLITE_BUSY") || Date.now() >= end) throw err;
    } finally {
      db?.close();
    }
  }
}

const isLink = (path: string) => lstatSync(path).isSymbolicLink();
const link = (target: string, path: string) => symlinkSync(target, path, "junction");

/** The home is as it was before the move: the data in a real folder at the old place, and nothing at the new one. */
function expectNotMoved(h: ReturnType<typeof home>): void {
  expect(isLink(h.old)).toBe(false);
  expect(marks(h.old)).toEqual(["row"]);
  expect(existsSync(join(h.old, "denylist.txt"))).toBe(true);
  expect(existsSync(h.new)).toBe(false);
}

describe("which data folder is in use", () => {
  const folder = "console.log(h.dataFolder())";

  test("only the new one, or the old one is a link to it: the new one", () => {
    const h = home();
    fill(h.new);
    expect(h.js(folder)).toBe(h.new);
    link(h.new, h.old);
    expect(h.js(folder)).toBe(h.new);
  }, SLOW);

  test("only the old one: the old one, also when it is the user's own link to another folder", () => {
    const h = home();
    fill(h.old);
    expect(h.js(folder)).toBe(h.old);
    renameSync(h.old, join(h.root, "mine"));
    link(join(h.root, "mine"), h.old);
    expect(h.js(folder)).toBe(h.old);
  }, SLOW);

  test("neither: the new one, which the first save creates", () => {
    const h = home();
    expect(h.js(folder)).toBe(h.new);
    expect(existsSync(h.new)).toBe(false);
    expect(h.js("d.closeStore(d.openStore())")).toBe("");
    expect(existsSync(join(h.new, "store.sqlite"))).toBe(true);
    expect(existsSync(h.old)).toBe(false);
  }, SLOW);

  test("two folders: an error names both, and nothing is written", () => {
    const h = home();
    fill(h.new, "a");
    fill(h.old, "b");
    for (const args of [["lint"], ["store", "query", "unused-skills"], ["store", "move"]]) {
      const r = h.cli(...args);
      expect(r.code).toBe(1);
      expect(r.out).toStartWith(`The Harness has two data folders, ${h.new} and ${h.old}`);
    }
    expect([marks(h.new), marks(h.old)]).toEqual([["a"], ["b"]]);
  }, SLOW);

  test("a link to a folder that is gone: an error, and no empty Store", () => {
    const h = home();
    fill(h.new);
    link(h.new, h.old);
    rmSync(join(h.root, ".lucid"), { recursive: true });
    const r = h.cli("store", "query", "unused-skills");
    expect(r.code).toBe(1);
    expect(r.out).toStartWith("The Harness's data folder is missing");
    expect(existsSync(h.new)).toBe(false);
  }, SLOW);

  test("opening the Store never creates the old folder", () => {
    const h = home();
    expect(h.js(`d.openStore(${JSON.stringify(join(h.old, "store.sqlite"))})`)).toStartWith("error:");
    expect(existsSync(h.old)).toBe(false);
  }, SLOW);
});

describe("the variables", () => {
  test("each path is read under both names, and two different values are an error", () => {
    const h = home();
    for (const [name, read] of [["HOME", "d.storePath()"], ["TRANSCRIPTS", "i.transcriptsRoot()"], ["DENYLIST", "p.loadDenylist()"]] as const) {
      const [a, b] = [join(h.root, "a"), join(h.root, "b")];
      for (const variable of [`LUCID_HARNESS_${name}`, `SKILLS_HARNESS_${name}`]) expect(h.js(`console.log(${read})`, { [variable]: a })).toContain(a);
      expect(h.js(`console.log(${read})`, { [`LUCID_HARNESS_${name}`]: a, [`SKILLS_HARNESS_${name}`]: b })).toBe(
        `error: LUCID_HARNESS_${name} and SKILLS_HARNESS_${name} are both set, to different values. Unset SKILLS_HARNESS_${name}.`,
      );
      expect(h.js(`console.log(h.harnessVar("${name}"))`, { [`LUCID_HARNESS_${name}`]: "", [`SKILLS_HARNESS_${name}`]: a })).toBe(a);
    }
  }, SLOW);

  test("LUCID_HARNESS_HOME does not hide the denylist", () => {
    const h = home();
    fill(h.old);
    expect(h.js("console.log(p.loadDenylist().length)", { LUCID_HARNESS_HOME: join(h.root, "elsewhere") })).toBe("2");
  }, SLOW);

  test("either NO_HOOK name skips the hook", () => {
    const h = home();
    for (const name of ["LUCID_HARNESS_NO_HOOK", "SKILLS_HARNESS_NO_HOOK"])
      expect(h.spawn(["bun", CLI, "store", "import", "--hook"], { [name]: "1" })).toEqual({ code: 0, out: "hook skipped inside a Harness run" });
  }, SLOW);

  test("the sessions that the Harness starts get both NO_HOOK names", () => {
    const h = home();
    // Stands in for `claude`: it answers with the two names that it was given.
    const fake = join(h.root, "fake.ts");
    writeFileSync(fake, `const both = [process.env.LUCID_HARNESS_NO_HOOK, process.env.SKILLS_HARNESS_NO_HOOK].join();
      console.log(JSON.stringify({ result: both === "1,1" ? "MISS" : "NOT", is_error: true, total_cost_usd: 0 }));`);
    expect(
      h.js(`const audit = await import(${JSON.stringify(join(SRC, "store", "audit.ts"))}), runners = await import(${JSON.stringify(join(SRC, "improve", "runners.ts"))});
        const claude = ["bun", ${JSON.stringify(fake)}];
        console.log((await audit.claudeJudge("m", claude)("p", "s", "d", 1)).verdict, (await runners.defaultRunners(claude).claude("p", ${JSON.stringify(h.root)}, 1)).error);`),
    ).toBe("plausible_miss MISS");
    // The nightly pass runs detached and shows nothing, so its stand-in writes a file.
    const seen = join(h.root, "seen.txt");
    const cli = join(h.root, "cli.ts");
    writeFileSync(cli, `await Bun.write(${JSON.stringify(seen)}, [process.env.LUCID_HARNESS_NO_HOOK, process.env.SKILLS_HARNESS_NO_HOOK, ...process.argv.slice(2)].join());`);
    expect(
      h.js(`(await import(${JSON.stringify(join(SRC, "store", "nightly.ts"))})).startNightlyInBackground(${JSON.stringify(cli)});
        const { readFileSync, existsSync } = await import("node:fs");
        for (let n = 0; n < 200 && !(existsSync(${JSON.stringify(seen)}) && readFileSync(${JSON.stringify(seen)}, "utf8")); n++) await Bun.sleep(50);
        console.log(readFileSync(${JSON.stringify(seen)}, "utf8"));`),
      // The judge costs money, so the pass that starts by itself leaves it out.
    ).toBe("1,1,store,nightly,--no-judge");
  }, SLOW);
});

describe("the hook at the start of a session", () => {
  test("starts a pass that is due, imports nothing and says nothing, because its output would reach Claude", async () => {
    const h = home();
    const start = () => h.spawn(["bun", CLI, "store", "import", "--hook", "--start"]);
    // Without a Store there is nothing to look at.
    expect(start()).toEqual({ code: 0, out: "" });
    expect(existsSync(join(h.new, "store.sqlite"))).toBe(false);
    fill(h.new);
    const end = Date.now() + 70_000;
    const pass = () => readWhenFree(join(h.new, "store.sqlite"), end, (db) => ({ finished: getMeta(db, "last_nightly"), problem: passProblem(db) }));
    expect(pass()).toEqual({ finished: undefined, problem: undefined });
    expect(h.spawn(["bun", CLI, "store", "import", "--hook", "--start"], { LUCID_HARNESS_NO_HOOK: "1" })).toEqual({ code: 0, out: "" });
    const began = Date.now();
    expect(start()).toEqual({ code: 0, out: "" });
    // The pass runs git once for each skill that was never used, here all of them. On Windows a process in the background
    // needs up to 20 seconds for that. So this waits for the pass, which `passProblem` gives up on after a minute.
    let last = pass();
    while (!last.finished && !last.problem && Date.now() < end) {
      await Bun.sleep(100);
      last = pass();
    }
    expect(last.problem).toBeUndefined();
    expect(Number(last.finished)).toBeGreaterThanOrEqual(began);
  }, 90_000);
});

describe("harness store move", () => {
  test("moves the data; an older checkout and this one then share it, and the printed command undoes it", () => {
    const h = home();
    fill(h.old);
    const before = h.cli("store", "import", h.root);
    expect(before.out).toContain(`The data is still in ${h.old}. Run \`bun run harness store move\` to move it.`);

    const r = h.cli("store", "move");
    expect(r.code).toBe(0);
    expect(r.out).toContain(`Moved ${h.old} to ${h.new}.\nStore: ok. Denylist: 2 term(s).`);
    expect(isLink(h.old)).toBe(true);
    expect(realpathSync(h.old)).toBe(realpathSync(h.new));

    // An older checkout opens the old path; this one finds the new folder by itself.
    const db = openStore(join(h.old, "store.sqlite"));
    setMeta(db, "from-older", "x");
    closeStore(db);
    expect(h.js('const db = d.openStore(); d.setMeta(db, "from-new", "x"); d.closeStore(db); console.log(d.storePath())')).toBe(join(h.new, "store.sqlite"));
    expect(marks(h.old)).toEqual(expect.arrayContaining(["from-new", "from-older", "row"]));
    expect(marks(h.new)).toEqual(marks(h.old));
    expect(readFileSync(join(h.old, "denylist.txt"), "utf8")).toContain("zanzibarco");
    expect(h.cli("lint").out).toContain("Denylist: 2 term(s)");
    expect(h.cli("store", "import", h.root).out).not.toContain("still in");

    // Running it again changes nothing.
    const again = h.cli("store", "move");
    expect(again.code).toBe(0);
    expect(again.out).toContain(`The data is already in ${h.new}.`);

    const undo = /To go back: (?:in cmd\.exe: )?(.+)$/m.exec(r.out)![1]!;
    const script = join(h.root, WINDOWS ? "undo.cmd" : "undo.sh");
    writeFileSync(script, WINDOWS ? `@${undo}\r\n` : undo);
    expect(h.spawn(WINDOWS ? ["cmd.exe", "/d", "/c", script] : ["sh", script]).code).toBe(0);
    expect(isLink(h.old)).toBe(false);
    expect(existsSync(h.new)).toBe(false);
    expect(h.js("console.log(h.dataFolder(), p.loadDenylist().length)")).toBe(`${h.old} 2`);
    expect(marks(h.old)).toContain("from-new");
  }, SLOW);

  test("refuses while another process has the Store open, and moves it once that is done", async () => {
    const h = home();
    fill(h.old);
    const holder = Bun.spawn(
      ["bun", "-e", `const { openStore, closeStore } = await import(${JSON.stringify(join(SRC, "store", "db.ts"))});
        const db = openStore(${JSON.stringify(join(h.old, "store.sqlite"))}); console.log("open");
        for await (const _ of Bun.stdin.stream()) break;
        closeStore(db);`],
      { stdin: "pipe", stdout: "pipe", env: homeEnv(h.root) },
    );
    await holder.stdout.getReader().read();
    const r = h.cli("store", "move");
    expect(r.code).toBe(1);
    expect(r.out).toBe(`Nothing was moved: another process has the Store open. Wait until it is done, then run this again. The data is in ${h.old}.`);
    expectNotMoved(h);
    holder.stdin.write("go\n");
    holder.stdin.end();
    expect(await holder.exited).toBe(0);
    expect(h.cli("store", "move").code).toBe(0);
    expect(marks(h.new)).toEqual(["row"]);
  }, SLOW);

  test("keeps the rows of a killed process that were only in the WAL", async () => {
    const h = home();
    fill(h.old);
    const writer = Bun.spawn(
      ["bun", "-e", `const { openStore, setMeta } = await import(${JSON.stringify(join(SRC, "store", "db.ts"))});
        const db = openStore(${JSON.stringify(join(h.old, "store.sqlite"))}); setMeta(db, "wal-only", "x"); console.log("written");
        await Bun.sleep(60_000);`],
      { stdout: "pipe", env: homeEnv(h.root) },
    );
    await writer.stdout.getReader().read();
    writer.kill("SIGKILL");
    await writer.exited;
    expect(statSync(join(h.old, "store.sqlite-wal")).size).toBeGreaterThan(0);
    expect(h.cli("store", "move").code).toBe(0);
    expect(marks(h.new)).toEqual(["row", "wal-only"]);
  }, SLOW);

  test("after a crash between the rename and the link, this code works, and running it again adds the link", () => {
    const h = home();
    fill(h.old);
    mkdirSync(join(h.root, ".lucid"));
    renameSync(h.old, h.new);
    expect(h.js("console.log(h.dataFolder(), p.loadDenylist().length)")).toBe(`${h.new} 2`);
    const r = h.cli("store", "move");
    expect(r.code).toBe(0);
    expect(r.out).toContain("Added the missing link.");
    expect(marks(h.old)).toEqual(["row"]);
  }, SLOW);

  test("puts the folder back when the link cannot be made", () => {
    const h = home();
    fill(h.old);
    expect(h.js('h.moveHome(d.releaseStore, () => { throw new Error("no links here"); })')).toBe(
      `error: Nothing was moved: the link at ${h.old} could not be made: no links here. The data is in ${h.old}.`,
    );
    expectNotMoved(h);
  }, SLOW);

  test("refuses a damaged Store, a folder that a variable names, and a link that the user made", () => {
    const h = home();
    fill(h.old);
    const named = h.spawn(["bun", CLI, "store", "move"], { SKILLS_HARNESS_HOME: h.old });
    expect(named.code).toBe(1);
    expect(named.out).toContain("Nothing was moved: LUCID_HARNESS_HOME or SKILLS_HARNESS_HOME names the folder");
    expectNotMoved(h);

    writeFileSync(join(h.old, "store.sqlite"), "not a database, but long enough to be read as one".repeat(100));
    const damaged = h.cli("store", "move");
    expect(damaged.code).toBe(1);
    expect(damaged.out).toStartWith("Nothing was moved: the Store cannot be read");
    expect(existsSync(h.new)).toBe(false);

    renameSync(h.old, join(h.root, "mine"));
    link(join(h.root, "mine"), h.old);
    const mine = h.cli("store", "move");
    expect(mine.code).toBe(1);
    expect(mine.out).toContain(`${h.old} is a link to`);
    expect(existsSync(h.new)).toBe(false);
  }, SLOW);

  test("no data: it says so, and creates nothing", () => {
    const h = home();
    const r = h.cli("store", "move");
    expect(r).toEqual({ code: 0, out: `There is no data to move. New data goes to ${h.new}.` });
    expect([existsSync(h.old), existsSync(h.new)]).toEqual([false, false]);
  }, SLOW);

  // A folder on another disk than the temporary one: Linux has /dev/shm, and the Windows runner keeps the repo on D:.
  const other = ["/dev/shm", REPO_ROOT].find((d) => existsSync(d) && (WINDOWS ? parse(d).root !== parse(realpathSync(tmp)).root : statSync(d).dev !== statSync(tmp).dev));
  test.skipIf(!other)("refuses when ~/.lucid is on another disk", () => {
    const h = home();
    fill(h.old);
    const disk = mkdtempSync(join(other!, ".harness-home-test-"));
    try {
      link(disk, join(h.root, ".lucid"));
      const r = h.cli("store", "move");
      expect(r.code).toBe(1);
      expect(r.out).toContain("is on another disk");
      expectNotMoved(h);
    } finally {
      rmSync(disk, { recursive: true, force: true });
    }
  }, SLOW);

  test.skipIf(!WINDOWS)("on Windows, an open file in the folder stops the rename", () => {
    const h = home();
    fill(h.old);
    const file = openSync(join(h.old, "denylist.txt"), "r");
    try {
      const r = h.cli("store", "move");
      expect(r.code).toBe(1);
      expect(r.out).toStartWith("Nothing was moved:");
      expectNotMoved(h);
    } finally {
      closeSync(file);
    }
  }, SLOW);
});
