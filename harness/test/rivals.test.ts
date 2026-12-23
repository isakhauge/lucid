// Two versions in code of one question, on a real repo: each has its own worktree, its own branch and its own port.
// It runs without a wall on every system that has a shell, and behind the wall too where `srt` is there and a server can
// be opened, which is macOS. The servers start nothing, and end by themselves after a minute.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { running, show } from "../../plugins/lucid/skills/workspace-show-artifacts/scripts/gallery";
import { LABEL, SRT } from "../../plugins/lucid/skills/building-prototype-design/scripts/run";

const SCRIPTS = join(import.meta.dir, "../../plugins/lucid/skills");
const RUN = join(SCRIPTS, "building-prototype-design/scripts/run.ts"), STOP = join(SCRIPTS, "workspace-toss-version/scripts/stop.ts");
const srt = process.platform === "darwin" ? Bun.which("srt") : null;
const hasWall = srt !== null && Bun.spawnSync([srt, "--version"]).stdout.toString().trim() === SRT;
const temps: string[] = [];
afterAll(() => { for (const at of temps) rmSync(at, { recursive: true, force: true }); });

const SERVER = `setTimeout(() => process.exit(), 60_000);
require("node:http").createServer((_, a) => a.end(require("node:fs").readFileSync("page.txt"))).listen(Number(process.env.PORT), "127.0.0.1");\n`;

/** A repo with one commit, and a Mission with the versions A and B, each in a worktree from that commit. */
function mission() {
  const at = realpathSync(mkdtempSync(join(tmpdir(), "rivals-")));
  temps.push(at);
  const repo = join(at, "shop"), folder = join(at, "mission", "artifacts"), home = join(at, "home");
  for (const one of [repo, folder, home]) mkdirSync(one, { recursive: true });
  const kept = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
  const env = { ...kept, HOME: home, GIT_CONFIG_NOSYSTEM: "1" };
  const command = (cwd: string, ...args: string[]) => {
    const { exitCode, stdout, stderr } = Bun.spawnSync(args, { cwd, env });
    return { code: exitCode, out: (stdout.toString() + stderr.toString()).trim() };
  };
  const git = (cwd: string, ...args: string[]) => command(cwd, "git", "-c", "user.name=x", "-c", "user.email=x@x", ...args);
  git(repo, "init", "-q", "-b", "main");
  writeFileSync(join(repo, "server.js"), SERVER);
  writeFileSync(join(repo, "page.txt"), "main\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "Start");
  const start = git(repo, "rev-parse", "HEAD").out;
  writeFileSync(join(at, "mission", "mission.md"), "---\nstatus: open\n---\n# Late orders\n");
  const version = (letter: string, tree: string) => {
    const note = join(folder, `late-orders-${letter}.md`);
    git(repo, "worktree", "add", "-q", "-b", `late-orders-${letter}`, tree, start);
    writeFileSync(join(tree, "page.txt"), `version ${letter}\n`);
    git(tree, "commit", "-qam", `Try version ${letter}`);
    writeFileSync(note, `---\nstatus: open\nupdated: 2026-12-23\nnext: x\nquestion: Which one?\nverdict: none\nsource: ${repo} at ${start.slice(0, 7)}, from page.txt\n---\n# Way ${letter}\n\nWhat it does.\n`);
    const serve = (...flags: string[]) => command("/", process.execPath, "--cwd=/", RUN, "start", note, tree, "--serve", ...flags, "--", process.execPath, "--no-env-file", "server.js");
    return {
      note, tree,
      start: (isWalled: boolean) => {
        const { out } = isWalled ? serve() : serve("--yes", /--yes (\w+)/.exec(serve("--no-wall").out)![1]!);
        const address = /running: (\S+)/.exec(out)?.[1];
        if (address === undefined) throw new Error(out);
        return address;
      },
      stop: () => command("/", process.execPath, "--cwd=/", STOP, note).out,
      reach: () => /^reach: (.*)$/m.exec(readFileSync(note, "utf8"))?.[1],
    };
  };
  const a = version("a", join(at, "mission", "shop")), b = version("b", join(at, "mission", "shop-late-orders-b"));
  return { repo, start, git, a, b, gallery: async () => { show(folder, () => {}, await running(folder)); return readFileSync(join(folder, "index.html"), "utf8"); } };
}
const page = (address: string) => fetch(address).then((answer) => answer.text(), () => "gone");

describe.skipIf(process.platform === "win32").each([["without a wall", false], ["behind the wall", true]] as const)("two versions in code, %s", (_, isWalled) => {
  test.skipIf(isWalled && !hasWall)("both answer, and what happens to one leaves the other running and its worktree alone", async () => {
    const { repo, start, git, a, b, gallery } = mission();
    try {
      const [atA, atB] = [a.start(isWalled), b.start(isWalled)];
      expect(atA).not.toBe(atB);
      expect([await page(atA), await page(atB)]).toEqual(["version a\n", "version b\n"]);
      const both = await gallery();
      for (const [address, one] of [[atA, a], [atB, b]] as const) {
        expect(both).toContain(`<a href="${address}"`);
        if (isWalled) expect(one.reach()).toBe("ports");
        expect(both).toContain(LABEL[one.reach() as "ports"]);
      }
      expect(both).not.toContain("<iframe");

      expect(a.stop()).toMatch(/^stopped: [1-9]/);
      expect([await page(atA), await page(atB)]).toEqual(["gone", "version b\n"]);
      const one = await gallery();
      expect(one).not.toContain(atA);
      expect(one).toContain("say <code>/lucid:building start version A</code>");
      expect(one).toContain(`<a href="${atB}"`);

      // The toss of A, as git-arrange-checkouts does it.
      expect(git(repo, "worktree", "remove", a.tree)).toEqual({ code: 0, out: "" });
      expect([existsSync(a.tree), await page(atB), readFileSync(join(b.tree, "page.txt"), "utf8")]).toEqual([false, "version b\n", "version b\n"]);
      expect(git(b.tree, "status", "--porcelain").out).toBe("");
      expect(git(repo, "branch", "--format=%(refname:short)").out.split("\n")).toEqual(["late-orders-a", "late-orders-b", "main"]);
      for (const one of ["a", "b"]) expect(git(repo, "merge-base", "main", `late-orders-${one}`).out).toBe(start);

      expect(b.stop()).toMatch(/^stopped: [1-9]/);
      expect(await page(atB)).toBe("gone");
    } finally { a.stop(); b.stop(); }
  }, 60_000);
});
