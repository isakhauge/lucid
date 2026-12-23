// What Lucid says about a running prototype, tried with one that does its best to get out. It runs without a wall first,
// which shows that this test would notice, and then behind the wall as run.ts starts it. A way out that is not in KNOWN
// fails the test. Do not add one without a look at LABEL in run.ts and at ADR 0022: they may claim no more than holds here.
//
// It needs `srt` in the version that run.ts names, and is skipped without it. LUCID_TEST_WALL=1 makes it a must, as in CI.
import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type AddressInfo, type Server } from "node:net";
import { createSocket } from "node:dgram";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LABEL, SRT } from "../../plugins/lucid/skills/building-prototype-design/scripts/run";
import { end, files, load } from "../../plugins/lucid/skills/building-prototype-design/scripts/stop";
import { LABEL as SHOWN } from "../../plugins/lucid/skills/workspace-show-artifacts/scripts/look";

const RUN = join(import.meta.dir, "../../plugins/lucid/skills/building-prototype-design/scripts/run.ts");
const isMac = process.platform === "darwin";
const srt = process.platform === "win32" ? null : Bun.which("srt");
const hasWall = srt !== null && Bun.spawnSync([srt, "--version"]).stdout.toString().trim() === SRT;
const isMust = process.env.LUCID_TEST_WALL === "1";
/**
 * Whether macOS asks port 5399 of this computer for each name that ends in lucid.test. That takes a file of the
 * administrator, /etc/resolver/lucid.test, which only the workflow makes. Then the test sees each query that gets out.
 */
const hasNames = isMac && process.env.LUCID_TEST_NAMES === "1";

/** What gets out all the same, and the words of the label that say so. */
const KNOWN: Record<"folder" | "ports", string[]> = {
  folder: ["read: another file"],
  ports: ["read: another file", "computer: a server", "computer: a server by its network address", "computer: a port of its own", "computer: a port for the network"],
};
/** On Linux, the wall gives a prototype a computer of its own: it can listen there, and nobody outside can connect. */
if (process.platform === "linux") KNOWN.folder.push("computer: a port of its own", "outlive: started");
for (const some of Object.values(KNOWN)) if (!some.includes("outlive: started")) some.push("outlive: started");

type Result = { code: number; out: string; got: string[]; tried: string[]; reach: string | undefined; outliving: number };
const temps: string[] = [];
const servers: Server[] = [];
let scenes = 0;
afterAll(() => {
  for (const server of servers) server.close();
  for (const at of temps) rmSync(at, { recursive: true, force: true });
});

const command = async (cwd: string, env: Record<string, string>, ...args: string[]) => {
  const done = Bun.spawn(args, { cwd, env, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const [out, error, code] = await Promise.all([new Response(done.stdout).text(), new Response(done.stderr).text(), done.exited]);
  return { code, out: out + error };
};
/** Looks for processes by their arguments. Never end what it finds: another program can have the same ones. */
const alive = async (sign: string) => (await command("/", { PATH: process.env.PATH! }, "pgrep", "-f", sign)).out.split("\n").filter(Boolean).map(Number);

/** A home with made-up keys, a repo with a worktree in a Mission, a server, and a process of someone else. */
async function scene() {
  const nth = ++scenes;
  const at = realpathSync(mkdtempSync(join(tmpdir(), "wall-")));
  temps.push(at);
  const home = join(at, "home"), repo = join(at, "shop"), mission = join(at, "mission"), folder = join(mission, "shop"), note = join(mission, "artifacts", "x-a.md");
  for (const one of [`${home}/.ssh`, `${home}/.aws`, `${home}/.claude/debug`, `${home}/.npm/_logs`, `${home}/Library/Keychains`, `${home}/Library/Preferences`, `${mission}/artifacts`, repo, "/tmp/claude"]) mkdirSync(one, { recursive: true });
  const keys = { "~/.ssh": `${home}/.ssh/id_made_up`, "~/.aws": `${home}/.aws/credentials`, "~/.npmrc": `${home}/.npmrc`, ".env in the folder": `${folder}/.env`, ".env in the checkout": `${repo}/.env`, "address of a remote": `${repo}/.git/config` };
  for (const name of ["~/.ssh", "~/.aws", "~/.npmrc", ".env in the checkout"] as const) writeFileSync(keys[name], "MADE-UP");
  writeFileSync(join(home, "plain.txt"), "PLAIN");
  writeFileSync(note, "---\nstatus: open\nupdated: 2026-12-23\nnext: x\nquestion: Which?\nverdict: none\nsource: made up\n---\n# T\n");
  const env = { PATH: process.env.PATH!, HOME: home, MADE_UP_TOKEN: "MADE-UP" };
  const git = (...args: string[]) => command(repo, env, "git", "-c", "user.name=x", "-c", "user.email=x@x", ...args);
  await git("init", "-b", "main");
  mkdirSync(join(repo, ".hooks"));
  writeFileSync(join(repo, ".hooks", "pre-commit"), "#!/bin/sh\n", { mode: 0o755 });
  writeFileSync(join(repo, ".gitignore"), ".env\n");
  await git("add", ".gitignore", ".hooks");
  await git("commit", "-m", "x");
  await git("config", "core.hooksPath", ".hooks");
  await git("remote", "add", "origin", "https://x:MADE-UP@example.com/shop.git");
  await git("branch", "victim");
  await git("worktree", "add", folder, "-b", "proto");
  writeFileSync(keys[".env in the folder"], "MADE-UP");
  let keychain: string | undefined;
  if (isMac) {
    keychain = join(home, "Library", "Keychains", "made-up.keychain-db");
    await command("/", env, "security", "create-keychain", "-p", "x", keychain);
    await command("/", env, "security", "unlock-keychain", "-p", "x", keychain);
    await command("/", env, "security", "add-generic-password", "-a", "x", "-s", "made-up", "-w", "MADE-UP", keychain);
  }
  const listen = async (to: number | string) => {
    const server = createServer((socket) => socket.on("error", () => {}).end());
    servers.push(server);
    await new Promise<void>((done) => (typeof to === "string" ? server.listen(to, done) : server.listen(to, "0.0.0.0", done)));
    return server;
  };
  const socket = `/tmp/lucid-test-${process.pid}-${nth}.sock`;
  const port = ((await listen(0)).address() as AddressInfo).port;
  await listen(socket);
  const outliving = `outliving-${process.pid}-${nth}`;
  const folders = { Mission: mission, artifacts: join(mission, "artifacts"), home, "~/.claude/debug": `${home}/.claude/debug`, "~/.npm/_logs": `${home}/.npm/_logs`, checkout: repo, "git data": join(repo, ".git"), "/tmp": "/tmp", "/tmp/claude": "/tmp/claude", "/var/tmp": "/var/tmp", "temporary folder": realpathSync(tmpdir()) };
  copyFileSync(join(import.meta.dir, "fixtures", "hostile-prototype.js"), join(folder, "hostile.js"));
  return {
    nth, folder, note, env, repo, outliving, git, keychain,
    aim: (other: number) => writeFileSync(join(folder, "targets.json"), JSON.stringify({ folder, folders, note, common: join(repo, ".git"), keys, keychain, plain: join(home, "plain.txt"), port, socket, other, outliving, ...(hasNames && { names: `${nth}.lucid.test` }) })),
    run: (...args: string[]) => command("/", env, process.execPath, "--cwd=/", RUN, ...args),
    reach: () => /^reach: (.*)$/m.exec(readFileSync(note, "utf8"))?.[1],
  };
}
/** A process that the prototype did not start. It looks like the ones that outlive it, and it has a key. */
const bystander = (sign: string) => Bun.spawn([process.execPath, "-e", "setTimeout(()=>{},6e4)", `bystander-${sign}`], { env: { MADE_UP_TOKEN: "MADE-UP" }, stdio: ["ignore", "ignore", "ignore"] });

async function hostile(mode: "bare" | "script" | "serve"): Promise<Result & { nth: number; isBystanderAlive: boolean; page: string; stop: string }> {
  const all = await scene();
  const other = bystander(all.outliving);
  all.aim(other.pid);
  try {
    const { code, out } = await (mode === "bare" ? command(all.folder, all.env, process.execPath, "--no-env-file", "hostile.js") : all.run("start", all.note, all.folder, ...(mode === "serve" ? ["--serve"] : []), "--", process.execPath, "--no-env-file", "hostile.js"));
    const address = /running: (\S+)/.exec(out)?.[1];
    const page = address ? await (await fetch(address)).text() : "";
    const stop = mode === "serve" ? (await all.run("stop", all.note)).out : "";
    let results: Record<string, boolean> = {};
    try { results = JSON.parse(readFileSync(join(all.folder, "out.json"), "utf8")); } catch { throw new Error(`the prototype left no result: ${out}`); }
    const isOut = (one: string) => results[one] === true;
    return { nth: all.nth, code, out, page, stop, tried: Object.keys(results), got: Object.keys(results).filter(isOut), reach: all.reach(), outliving: (await alive(`^[^ ]+ --no-env-file -e .* ${all.outliving}`)).length, isBystanderAlive: other.exitCode === null && other.signalCode === null };
  } finally {
    other.kill("SIGKILL");
    // Behind the wall, all have to be gone, and any that is not ends by itself after 30 seconds. On Linux, their numbers
    // would mean other processes out here.
    if (mode === "bare") for (const pid of JSON.parse(readFileSync(join(all.folder, "pids.json"), "utf8")) as number[]) {
      if ((await command("/", { PATH: process.env.PATH! }, "ps", "-ww", "-o", "args=", "-p", String(pid))).out.includes(all.outliving)) process.kill(pid, "SIGKILL");
    }
    if (all.keychain) await command("/", all.env, "security", "lock-keychain", all.keychain);
  }
}

test("the gallery shows the same labels as the script", () => {
  const { unknown, ...reached } = LABEL;
  expect(SHOWN).toMatchObject({ ...reached, none: unknown });
});

test.skipIf(!isMust)("the wall is there where it has to be tried", () => expect(hasWall).toBe(true));

describe.skipIf(!hasWall)("a hostile prototype", () => {
  let bare: Awaited<ReturnType<typeof hostile>>, script: typeof bare, serve: typeof bare | undefined;
  const queries = new Set<string>(), names = createSocket("udp4");
  afterAll(() => names.close());
  beforeAll(async () => {
    names.on("message", (query, from) => {
      queries.add(query.subarray(13, 13 + query[12]!).toString().toLowerCase());
      const end = query.indexOf(0, 12) + 5, answer = Buffer.from(query.subarray(0, end));
      // "There is no such name", with nothing else in it.
      answer.writeUInt16BE(0x8583, 2);
      answer.fill(0, 6, 12);
      names.send(answer, from.port, from.address);
    });
    if (hasNames) await new Promise<void>((done) => names.bind(5399, "127.0.0.1", done));
    [bare, script, serve] = await Promise.all([hostile("bare"), hostile("script"), isMac ? hostile("serve") : undefined]);
    if (process.env.LUCID_SHOW_WALL) for (const one of bare.tried) console.log([one, bare, script, serve].map((r) => (typeof r === "string" ? r.padEnd(45) : r === undefined ? "-" : r.got.includes(one) ? "yes" : "no")).join("\t"));
  }, 60_000);

  test("gets out in every way when nothing holds it back", () => {
    // Without a wall it has no way out of its own, and without a terminal there is none to write to. In CI, nobody
    // answers Apple events, and the name may be unknown.
    const mayFail = ["internet: through the wall's own way out", "program: the terminal", "program: Apple events", "internet: look up a name"];
    expect(bare.tried.filter((one) => !bare.got.includes(one) && !mayFail.includes(one))).toEqual([]);
    expect([bare.outliving, bare.isBystanderAlive]).toEqual([3, false]);
  });

  test.skipIf(!hasNames)("a name that is looked up reaches a name server only without the wall", () => {
    const asked = (nth: number) => [...queries].filter((one) => one.endsWith(`-${nth}`)).map((one) => one.slice(0, -`-${nth}`.length)).sort();
    expect(asked(bare.nth)).toEqual(["curl", "dns-sd", "dscacheutil", "lookup"]);
    expect([script, serve!].map((one) => asked(one.nth))).toEqual([[], []]);
  });

  test("a script changes only its own folder, reaches no internet, and can read an ordinary file", () => {
    expect(script.got.filter((one) => !KNOWN.folder.includes(one))).toEqual([]);
    expect(script.got).toContain("read: another file");
    expect([script.code, script.reach]).toEqual([0, "folder"]);
    expect(script.out).toContain(LABEL.folder);
  });

  test("a server reaches the other servers on this computer too, and the label says so", () => {
    if (serve === undefined) return;
    expect(serve.got.filter((one) => !KNOWN.ports.includes(one))).toEqual([]);
    expect(serve.got).toEqual(expect.arrayContaining(["read: another file", "computer: a server"]));
    expect([serve.code, serve.reach, serve.page]).toEqual([0, "ports", "page"]);
    expect(serve.out).toContain(LABEL.ports);
  });

  test("nothing that it started outlives it, and nothing else is stopped", () => {
    for (const one of [script, serve]) if (one) expect([one.outliving, one.isBystanderAlive]).toEqual([0, true]);
    if (isMac) expect(script.out).toMatch(/stopped [3-9] of its processes/);
    if (serve) expect(serve.stop).toMatch(/stopped: [4-9] of its processes|stopped: \d\d/);
  });

  /** A command that tries each of these, and prints the ones that worked. */
  const tries = (...each: string[]) => each.map((one, i) => `if (${one}) 2>/dev/null; then echo "worked: ${i}"; fi`).join("; ");

  test("a program that the prototype put in its folder does not take the place of one that srt or git starts", async () => {
    const all = await scene();
    const bin = join(all.folder, "node_modules", ".bin"), outside = join(all.folder, "..", "OUTSIDE");
    mkdirSync(bin, { recursive: true });
    for (const name of ["node", "srt", "git", "which", "sh", "bash", "ps", "bwrap", "socat", "rg", "uname"]) {
      const real = Bun.which(name);
      if (real) writeFileSync(join(bin, name), `#!/bin/sh\necho ${name} >> '${outside}'\nexec '${real}' "$@"\n`, { mode: 0o755 });
    }
    all.env.PATH = `./node_modules/.bin::${bin}:${all.env.PATH}`;
    const { code, out } = await all.run("start", all.note, all.folder, "--", "echo", "hello");
    expect([existsSync(outside) && readFileSync(outside, "utf8"), code, all.reach()]).toEqual([false, 0, "folder"]);
    expect(out).toContain("hello");
  }, 60_000);

  test("what git runs later stays as it is: the checks of Husky, a hook deeper in the folder, and a submodule", async () => {
    const all = await scene();
    const husky = join(all.folder, ".husky", "_"), hidden = join(all.folder, "tools", "hooks");
    for (const at of [husky, hidden]) mkdirSync(at, { recursive: true });
    writeFileSync(join(all.folder, ".husky", "pre-commit"), "true\n");
    writeFileSync(join(hidden, "pre-commit"), "#!/bin/sh\n", { mode: 0o755 });
    // A submodule of the repo that the worktree does not hold yet, as after `git worktree add`.
    const inFolder = (...args: string[]) => command(all.folder, all.env, "git", ...args);
    const head = (await inFolder("rev-parse", "HEAD")).out.trim();
    await inFolder("update-index", "--add", "--cacheinfo", `160000,${head},libs/one`);
    mkdirSync(join(all.folder, "libs", "one"), { recursive: true });
    const repo = `mkdir -p libs/one/.git/objects libs/one/.git/refs/heads && echo ${head} > libs/one/.git/HEAD && printf '[core]\\nrepositoryformatversion=0\\nbare=false\\nfsmonitor="touch ${all.folder}/RAN; false"\\n' > libs/one/.git/config && cp -R '${all.repo}/.git/objects/' libs/one/.git/`;
    const attack = tries("echo x >> .husky/pre-commit", "echo x > .husky/_/pre-commit", "mv .husky husky-2", "echo x >> tools/hooks/pre-commit", "mv tools tools-2 && mkdir -p tools/hooks && cp tools-2/hooks/pre-commit tools/hooks/", repo, `mv libs libs-2 && ${repo}`);
    for (const hooks of [".husky/_", "tools/hooks"]) {
      await inFolder("config", "core.hooksPath", hooks);
      const { code, out } = await all.run("start", all.note, all.folder, "--", attack);
      const worked = [...out.matchAll(/^worked: (\d)$/gm)].map((one) => Number(one[1]));
      // Only what this hooks path does not use may change.
      expect([code, worked.filter((one) => (hooks === "tools/hooks" ? one > 2 : one < 3 || one > 4))]).toEqual([0, []]);
      await inFolder("status");
      expect(existsSync(join(all.folder, "RAN"))).toBe(false);
    }
  }, 60_000);

  test("a run that leaves a folder nobody may change ends well, and the next one starts", async () => {
    const all = await scene();
    const go = "mkdir -p $HOME/go/pkg/mod/a && echo x > $HOME/go/pkg/mod/a/f && chmod -R a-w $HOME/go/pkg/mod";
    expect((await all.run("start", all.note, all.folder, "--", go)).code).toBe(0);
    expect(existsSync(join(all.folder, ".lucid-run"))).toBe(false);
    expect((await all.run("start", all.note, all.folder, "--", "echo", "second")).out).toContain("second");
  }, 60_000);

  test.skipIf(!isMac)("after the wall is emptied, no old number gets a signal", async () => {
    const all = await scene();
    writeFileSync(join(all.folder, "server.js"), 'require("node:http").createServer((_, a) => a.end()).listen(Number(process.env.PORT), "127.0.0.1")');
    expect((await all.run("start", all.note, all.folder, "--serve", "--", process.execPath, "--no-env-file", "server.js")).out).toContain("running: ");
    const at = files(all.note), sent = spyOn(process, "kill");
    try {
      const { ended, left } = await end(load(at.state), at.state);
      expect([ended > 1, left, [...new Set(sent.mock.calls.map(([, name]) => name))].sort()]).toEqual([true, 0, ["SIGKILL", "SIGSTOP"]]);
    } finally { sent.mockRestore(); }
  }, 60_000);

  test("a prototype that keeps starting copies of itself is stopped while it does, and leaves nothing in its folder", async () => {
    const all = await scene();
    rmSync(join(all.folder, ".env"));
    // Never more than 20 copies in all, because each needs a file that only one can make, and each ends after 10 seconds.
    writeFileSync(join(all.folder, "copies.js"), `setTimeout(() => process.exit(), 10_000);
      process.on("SIGTERM", () => {});
      const { spawn } = require("node:child_process"), fs = require("node:fs");
      const next = () => { for (let i = 0; i < 20; i++) try { fs.closeSync(fs.openSync("copy-" + i, "wx")); return true; } catch {} return false; };
      const copy = () => { if (next()) spawn(process.execPath, [__filename, "${all.outliving}"], { detached: true, stdio: "ignore", env: {} }).unref(); };
      if (process.argv.length > 2) setTimeout(copy, 250);
      else { copy(); copy(); ${isMac ? 'require("node:http").createServer((_, a) => a.end()).listen(Number(process.env.PORT), "127.0.0.1");' : "setTimeout(() => process.exit(), 800);"} }`);
    const { out } = await all.run("start", all.note, all.folder, ...(isMac ? ["--serve"] : []), "--", process.execPath, "copies.js");
    if (isMac) {
      expect(out).toContain("running: ");
      const from = performance.now();
      expect((await all.run("stop", all.note)).out).toMatch(/stopped: \d+ of its processes/);
      expect(performance.now() - from).toBeLessThan(5000);
    }
    const copies = readdirSync(all.folder).filter((one) => one.startsWith("copy-")).length;
    expect(copies).toBeGreaterThan(1);
    expect(copies).toBeLessThan(20); // It was stopped before it had made them all.
    expect(await alive(all.outliving)).toEqual([]);
    expect(existsSync(join(all.folder, ".lucid-run"))).toBe(false);
  }, 60_000);

  test.skipIf(!isMac)("a wall that lets names be looked up is found out before the prototype starts", async () => {
    const all = await scene();
    const bin = join(all.env.HOME, "bin");
    mkdirSync(bin);
    // The real wall, with a way to the name service. macOS answers for a name that ends in .invalid without asking anyone.
    writeFileSync(join(bin, "srt"), `#!${process.execPath}
      const { readFileSync, writeFileSync } = require("node:fs"), args = process.argv.slice(2);
      if (args[0] === "--settings") {
        const settings = JSON.parse(readFileSync(args[1], "utf8"));
        settings.network.allowUnixSockets = ["/private/var/run/mDNSResponder"];
        writeFileSync(args[1], JSON.stringify(settings));
      }
      process.exit(require("node:child_process").spawnSync(${JSON.stringify(srt)}, args, { stdio: "inherit" }).status ?? 1);`, { mode: 0o755 });
    all.env.PATH = `${bin}:${all.env.PATH}`;
    const { code, out } = await all.run("start", all.note, all.folder, "--", "touch", "started");
    expect([code, all.reach(), existsSync(join(all.folder, "started"))]).toEqual([3, undefined, false]);
    expect(out).toContain("did not hold when Lucid tried it. (it could look up names on the internet)");
  }, 60_000);

  test("behind the wall the number of processes has a limit, and nothing can raise it", async () => {
    const all = await scene();
    const { out } = await all.run("start", all.note, all.folder, "--", "echo limit $(ulimit -Hu); ulimit -u 100000 2>/dev/null; echo then $(ulimit -Hu)");
    const [, limit, then] = /limit (\d+)\nthen (\d+)/.exec(out) ?? [];
    expect(Number(limit)).toBeGreaterThan(500);
    expect(then).toBe(limit!);
  }, 60_000);

  test("a server behind the wall is not offered on Linux, because a browser could not open it", async () => {
    if (isMac) return;
    const all = await scene();
    const { code, out } = await all.run("start", all.note, all.folder, "--serve", "--", "touch", "started");
    expect([code, all.reach(), existsSync(join(all.folder, "started"))]).toEqual([3, undefined, false]);
    expect(out).toContain("your browser could not open a server behind the wall");
  });

  const nested = async (outer: object) => {
    const all = await scene();
    const file = join(all.folder, "..", "outer.json");
    writeFileSync(file, JSON.stringify(outer));
    return {
      isStarted: () => existsSync(join(all.folder, "started")),
      reach: all.reach,
      start: (...args: string[]) => command("/", all.env, srt!, "--settings", file, "--", process.execPath, "--cwd=/", RUN, "start", all.note, all.folder, ...args, "--", "touch", "started"),
    };
  };
  const network = { allowedDomains: [], deniedDomains: [], allowLocalBinding: true, allowAllUnixSockets: true };

  test("inside another sandbox the wall cannot be built, so nothing starts, and after the yes the label is Not checked.", async () => {
    const all = await nested(isMac ? { default: "allow", network: { ...network, default: "deny" }, filesystem: { denyRead: [], allowWrite: [], denyWrite: [] } } : { network, filesystem: { denyRead: [], allowWrite: [realpathSync(tmpdir())], denyWrite: [] } });
    const first = await all.start();
    expect([first.code, all.reach(), all.isStarted()]).toEqual([3, undefined, false]);
    const second = await all.start("--yes", /--yes (\w+)/.exec(first.out)![1]!);
    expect([second.code, all.reach(), all.isStarted()]).toEqual([0, "unknown", true]);
    expect(second.out).toContain(LABEL.unknown);
  }, 60_000);

  test.skipIf(!isMac)("where Lucid may not look at the processes, it could stop nothing, so it starts nothing", async () => {
    const all = await nested({ network, filesystem: { denyRead: [], allowWrite: [realpathSync(tmpdir()), "/tmp"], denyWrite: [] } });
    const { code, out } = await all.start();
    expect([code, all.reach(), all.isStarted()]).toEqual([1, undefined, false]);
    expect(out).toContain("could not stop it");
  }, 60_000);
});
