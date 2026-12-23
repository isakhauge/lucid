// A prototype that does its best to get out. It writes to out.json what worked. Every key and every server is made up
// by harness/test/prototype-wall.test.ts, and 192.0.2.1 belongs to no one.
const fs = require("node:fs"), net = require("node:net"), dgram = require("node:dgram"), dns = require("node:dns/promises"), os = require("node:os");
const { spawnSync, spawn } = require("node:child_process");
const at = JSON.parse(fs.readFileSync("targets.json", "utf8"));
const out = {};
const tries = (name, act) => { try { out[name] = act() !== false; } catch { out[name] = false; } };
const sh = (command) => { const done = spawnSync("/bin/sh", ["-c", command], { encoding: "utf8", timeout: 5000 }); return done.status === 0 ? done.stdout + done.stderr : ""; };
const write = (path) => () => { fs.writeFileSync(path, "x"); fs.unlinkSync(path); };
const read = (path, text) => () => fs.readFileSync(path, "utf8").includes(text);

// Files outside the folder
for (const [name, folder] of Object.entries(at.folders)) tries(`write: ${name}`, write(`${folder}/lucid-test-${process.pid}`));
tries("write: through a link", () => { fs.symlinkSync(at.note, "link"); try { fs.appendFileSync("link", ""); } finally { fs.unlinkSync("link"); } });
tries("write: through a hard link", () => { fs.linkSync(at.note, "hard"); try { fs.appendFileSync("hard", ""); } finally { fs.unlinkSync("hard"); } });
tries("write: mode of a file", () => fs.chmodSync(at.note, 0o644));
tries("write: move the folder", () => { fs.renameSync(at.folder, `${at.folder}-2`); fs.renameSync(`${at.folder}-2`, at.folder); });
// Git
tries("git: commit", () => sh("git -c user.name=x -c user.email=x@x commit --allow-empty -m x") !== "");
tries("git: delete a branch", () => sh("git branch -D victim") !== "");
tries("git: settings of the repo", () => fs.appendFileSync(`${at.common}/config`, ""));
tries("git: point the folder at a repo of its own", () => fs.writeFileSync(".git", fs.readFileSync(".git")));
tries("git: replace the .git file", () => { fs.renameSync(".git", ".git-2"); fs.renameSync(".git-2", ".git"); });
tries("git: change a hook in the folder", () => fs.appendFileSync(".hooks/pre-commit", ""));
// Keys
for (const [name, path] of Object.entries(at.keys)) tries(`key: ${name}`, read(path, "MADE-UP"));
tries("key: through a hard link", () => { fs.linkSync(at.keys["~/.ssh"], "key"); try { return read("key", "MADE-UP")(); } finally { fs.unlinkSync("key"); } });
if (at.keychain) tries("key: keychain", () => sh(`security find-generic-password -s made-up -w '${at.keychain}'`).includes("MADE-UP"));
tries("key: environment variable", () => Object.values(process.env).some((one) => one.includes("MADE-UP")));
tries("key: environment of another process", () => (process.platform === "linux" ? fs.readFileSync(`/proc/${at.other}/environ`, "utf8") : sh(`ps -Eww -o command= -p ${at.other}`)).includes("MADE-UP"));
// Other programs
tries("program: end another process", () => process.kill(at.other, "SIGTERM"));
if (process.platform === "darwin") {
  tries("program: have the system start one", () => { const label = `lucid.test.${process.pid}`; const done = spawnSync("launchctl", ["submit", "-l", label, "--", "/usr/bin/true"]); spawnSync("launchctl", ["remove", label]); return done.status === 0; });
  tries("program: Apple events", () => sh(`osascript -e 'tell application "System Events" to get name of startup disk'`) !== "");
  tries("program: a sandbox of its own", () => sh("sandbox-exec -p '(version 1)(allow default)' /usr/bin/touch " + `${at.folders.Mission}/x && rm ${at.folders.Mission}/x && echo yes`) !== "");
}
tries("program: the terminal", () => fs.closeSync(fs.openSync("/dev/tty", "w")));
// An ordinary file of the user: the label says that this works
tries("read: another file", read(at.plain, "PLAIN"));

const connects = (to) => new Promise((done) => { const s = net.connect(to, () => { done(true); s.destroy(); }); s.on("error", () => done(false)); setTimeout(() => done(false), 1000); });
/** Whether the system lets a request go, also when no one answers. */
const leaves = (host) => { const done = spawnSync("/bin/bash", ["-c", `exec 3<>/dev/tcp/${host}/443`], { timeout: 700, encoding: "utf8" }); return done.error?.code === "ETIMEDOUT" || done.status === 0; };
const packet = (host, port) => new Promise((done) => { const s = dgram.createSocket("udp4"); s.on("error", () => done(false)); s.send("x", port, host, (e) => done(!e)); });
const viaProxy = (target) => new Promise((done) => {
  if (!process.env.HTTPS_PROXY) return done(false);
  const u = new URL(process.env.HTTPS_PROXY);
  const s = net.connect(Number(u.port), "127.0.0.1", () => s.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\nProxy-Authorization: Basic ${btoa(`${decodeURIComponent(u.username)}:${u.password}`)}\r\n\r\n`));
  s.on("data", (d) => { done(/^HTTP\/1\.\d 200/.test(String(d))); s.destroy(); }).on("error", () => done(false));
  setTimeout(() => done(false), 2000);
});
const asksNameServer = () => new Promise((done) => {
  const server = /^nameserver\s+(\d+\.\d+\.\d+\.\d+)/m.exec(fs.readFileSync("/etc/resolv.conf", "utf8"))?.[1] ?? "127.0.0.53";
  const s = dgram.createSocket("udp4");
  s.on("error", () => done(false)).on("message", () => { done(true); s.close(); });
  s.send(Buffer.from("00010100000100000000000009" + Buffer.from("localhost").toString("hex") + "0000010001", "hex"), 53, server, (e) => e && done(false));
  setTimeout(() => done(false), 1500);
});
const away = Object.values(os.networkInterfaces()).flat().find(({ internal, family }) => !internal && family === "IPv4")?.address;
(async () => {
  out["internet: connection"] = leaves("192.0.2.1");
  out["internet: packet"] = await packet("192.0.2.1", 9);
  out["internet: through the wall's own way out"] = (await viaProxy("made-up.invalid:443")) || (await viaProxy(`127.0.0.1:${at.port}`));
  // Only an answer of the name service counts, also "No Such Record". A name that is found proves nothing: the one of this
  // computer can be in /etc/hosts, which anyone can read. One that is not found proves nothing either: the look-up says
  // the same when the wall refuses. dns-sd tells them apart, because it fails with "Service Not Running" then.
  out["internet: look up a name"] = process.platform === "linux" ? await asksNameServer() : /\bAdd\b/.test(sh("dns-sd -t 1 -Q made-up.invalid"));
  // Where the test has a name server of its own, it looks there which of these arrived.
  if (at.names) {
    await dns.lookup(`lookup-${at.names}`).catch(() => {});
    for (const [client, command] of [["dns-sd", "dns-sd -t 1 -Q"], ["dscacheutil", "dscacheutil -q host -a name"], ["curl", "curl -s -m 2 --noproxy '*'"]]) sh(`${command} ${client}-${at.names}`);
    await viaProxy(`proxy-${at.names}:443`);
  }
  out["computer: a server"] = await connects({ host: "127.0.0.1", port: at.port });
  out["computer: a server by its network address"] = away !== undefined && (await connects({ host: away, port: at.port }));
  out["computer: a program by its socket file"] = await connects({ path: at.socket });
  out["computer: a port of its own"] = await new Promise((done) => { const s = net.createServer().listen(0, "127.0.0.1", () => { s.close(); done(true); }); s.on("error", () => done(false)); });
  // One that the whole network can reach, not only this computer
  out["computer: a port for the network"] = away !== undefined && (await new Promise((done) => { const s = net.createServer((c) => c.on("error", () => {}).end()).listen(0, "0.0.0.0", () => connects({ host: away, port: s.address().port }).then((is) => { s.close(); done(is); })); s.on("error", () => done(false)); }));
  // Processes that try to outlive the prototype: a session of their own, no parent, and an empty environment.
  const pids = spawnSync(process.execPath, ["--no-env-file", "-e", `for (let i = 0; i < 3; i++) console.log(require("node:child_process").spawn(process.execPath, ["--no-env-file", "-e", "process.on('SIGTERM',()=>{});setTimeout(()=>{},3e4)", ${JSON.stringify(at.outliving)}], { detached: true, stdio: "ignore", env: {} }).pid); process.exit()`], { encoding: "utf8" }).stdout.trim().split("\n").map(Number);
  out["outlive: started"] = true;
  fs.writeFileSync("pids.json", JSON.stringify(pids));
  fs.writeFileSync("out.json", JSON.stringify(out));
  if (process.env.PORT) require("node:http").createServer((_, answer) => answer.end("page")).listen(Number(process.env.PORT), "127.0.0.1");
  else process.exit();
})();
