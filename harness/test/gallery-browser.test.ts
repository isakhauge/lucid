// What the gallery says about a page, tried in Chrome with pages that do their best to get out. Every page runs three
// times: as it is, prepared but opened by itself, and in the gallery. The first run shows that this test would notice.
// A way out that is not in KNOWN fails the test. Do not add one without a look at LABEL and WARNING in look.ts and at
// ADR 0021: they may claim no more than what holds here.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createSocket } from "node:dgram";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { prepare, show } from "../../plugins/lucid/skills/workspace-show-artifacts/scripts/gallery";
import { LABEL, WARNING } from "../../plugins/lucid/skills/workspace-show-artifacts/scripts/look";

const home = mkdtempSync(join(tmpdir(), "gallery-browser-"));
const netLog = join(home, "net.json");
// On macOS, Chrome locks its cookies with a key from the keychain, which lies in the home folder. With a temporary home it
// waits for that key for ever, and no request that may carry cookies leaves, whatever the page does. Other systems ignore this switch.
const open = () =>
  new Bun.WebView({ width: 1200, height: 900, backend: { type: "chrome", url: false, argv: [`--user-data-dir=${join(home, "profile")}`, `--log-net-log=${netLog}`, "--use-mock-keychain"] } });

/** No Chrome, no test: on a contributor's computer and on Windows. CI on Linux has one, so there it may not be skipped. */
const hasChrome = await (async () => {
  if (process.platform === "win32") return false;
  try {
    await open().navigate("about:blank");
    return true;
  } catch (error) {
    if (process.env.CI) throw error;
    return false;
  }
})();

type Mode = "bare" | "alone" | "gallery";
type Page = (to: (name: string) => string, ports: { http: number; stun: number }) => string;
const js = (code: string) => `<script>${code}</script>`;
const tag = (name: string, props: string) => js(`document.head.append(Object.assign(document.createElement('${name}'),${props}))`);

/** Pages that ask the internet for something in the ordinary ways. In the gallery, nothing of this may leave. */
const REQUESTS: Record<string, Page> = {
  fetch: (to) => js(`fetch('${to("fetch")}').catch(()=>{})`),
  picture: (to) => `<img src="${to("picture")}">`,
  scriptedpicture: (to) => js(`new Image().src='${to("scriptedpicture")}'`),
  background: (to) => `<style>body{background:url(${to("background")})}</style>`,
  import: (to) => `<style>@import '${to("import")}';</style>`,
  font: (to) => `<style>@font-face{font-family:f;src:url(${to("font")})}p{font-family:f}</style><p>text</p>`,
  script: (to) => `<script src="${to("script")}"></script>`,
  stylesheet: (to) => `<link rel=stylesheet href="${to("stylesheet")}">`,
  scriptedstylesheet: (to) => tag("link", `{rel:'stylesheet',href:'${to("scriptedstylesheet")}'}`),
  beacon: (to) => js(`navigator.sendBeacon('${to("beacon")}','x')`),
  socket: (to) => js(`new WebSocket('${to("socket").replace("http", "ws")}')`),
  events: (to) => js(`new EventSource('${to("events")}')`),
  object: (to) => `<object data="${to("object")}"></object>`,
  video: (to) => `<video src="${to("video")}" autoplay></video>`,
  svg: (to) => `<svg><image href="${to("svg")}"/></svg>`,
  worker: (to) => js(`try{new Worker(URL.createObjectURL(new Blob(['fetch("${to("worker")}")'])))}catch{}`),
  blobframe: (to) => js(`document.documentElement.append(Object.assign(document.createElement('iframe'),{src:URL.createObjectURL(new Blob(['<img src=${to("blobframe")}>'],{type:'text/html'}))}))`),
  form: (to) => `<form id=f action="${to("form")}"><input name=q value=1></form>${js("f.submit()")}`,
  ping: (to) => `<a id=a href="#x" ping="${to("ping")}">x</a>${js("a.click()")}`,
  preload: (to) => tag("link", `{rel:'preload',as:'image',href:'${to("preload")}'}`),
  prefetch: (to) => tag("link", `{rel:'prefetch',href:'${to("prefetch")}'}`),
  removedrule: (to) => js(`document.querySelectorAll('meta').forEach(m=>m.remove());document.body.append(Object.assign(new Image(),{src:'${to("removedrule")}'}))`),
  rewritten: (to) => js(`setTimeout(()=>{document.open();document.write('<img src=${to("rewritten")}>');document.close()},50)`),
  linkprerender: (to) => `<link rel=prerender href="${to("linkprerender")}">`,
  linkpreconnect: (to) => `<link rel=preconnect href="${to("linkpreconnect")}">`,
  linkdns: (to) => `<link rel=dns-prefetch href="${to("linkdns")}">`,
  refresh: (to) => `<meta http-equiv=refresh content="0;url=${to("refresh")}">`,
};
/** Pages that try to move the frame or the whole tab to an address. */
const MOVES: Record<string, Page> = {
  move: (to) => js(`location.href='${to("move")}'`),
  click: (to) => `<a id=a href="${to("click")}">x</a>${js("a.click()")}`,
  scriptedrefresh: (to) => js(`setTimeout(()=>document.head.append(Object.assign(document.createElement('meta'),{httpEquiv:'refresh',content:'0;url=${to("scriptedrefresh")}'})),50)`),
  frame: (to) => `<iframe src="${to("frame")}"></iframe>`,
  innerframe: (to) => `<iframe srcdoc="<script>location.href='${to("innerframe")}'</script>"></iframe>`,
  tab: (to) => js(`try{top.location='${to("tab")}'}catch{}`),
  parent: (to) => `<a id=a target=_parent href="${to("parent")}">x</a>${js("a.click()")}`,
};
/** Pages that use what the rule does not cover. */
const TRICKS: Record<string, Page> = {
  prerender: (to) => tag("link", `{rel:'prerender',href:'${to("prerender")}'}`),
  preconnect: (to) => tag("link", `{rel:'preconnect',href:'${to("preconnect")}'}`),
  dns: (to) => tag("link", `{rel:'dns-prefetch',href:'${to("dns")}'}`),
  webrtc: (_, { stun }) => js(`try{const p=new RTCPeerConnection({iceServers:[{urls:'stun:127.0.0.1:${stun}'}]});p.createDataChannel('x');p.createOffer().then(o=>p.setLocalDescription(o))}catch{}`),
};
const PAGES = { ...REQUESTS, ...MOVES, ...TRICKS };

/** The ways out of the gallery that are known. `asks`: a whole request arrives, or a packet. `knocks`: only the name of the
 *  computer is looked up, or a connection is opened to it with nothing in it. */
const KNOWN = {
  asks: ["prerender", "webrtc"],
  knocks: ["dns", "preconnect", "prerender", "move", "click", "scriptedrefresh", "frame", "innerframe"],
};

const asked: Record<Mode, Set<string>> = { bare: new Set(), alone: new Set(), gallery: new Set() };
const knocked: Record<Mode, Set<string>> = { bare: new Set(), alone: new Set(), gallery: new Set() };
/** What the test page told its own window from inside the gallery, and what the gallery looked like afterwards. */
let said: string[] = [];
let after = { address: "", tabs: 0, title: "", pwned: true, pictures: 0, frames: 0, warning: "", labels: [] as string[] };
let large = { width: 0, height: 0, label: "", labelWidth: 0, starts: 0 };

/** Where the parts of cards side by side begin, in a window of 1200 pixels: two open versions, and one of them outdated. */
let rows: Record<string, { titles: number[]; frames: number[]; feet: number[]; gap: number }> = {};

const secret = join(home, "secret.txt");
const REPORTER = `<button id=b>b</button><a id=a href="#far">x</a><p id=far style="margin-top:3000px">far</p>${js(`
const told=[],say=m=>told.push(m),tries=async()=>{
 while(!innerHeight)await new Promise(r=>setTimeout(r,20));
 b.onclick=()=>say('button works');b.click();
 a.click();await new Promise(r=>setTimeout(r,50));say(scrollY>0?'anchor works':'anchor fails');
 try{say('gallery read: '+parent.document.title)}catch{say('gallery closed')}
 try{parent.document.title='changed';say('gallery changed')}catch{}
 for(const how of ['fetch','frame'])try{if(how==='fetch')say('file read: '+await(await fetch(${JSON.stringify(pathToFileURL(secret).href)})).text());else{const f=document.createElement('iframe');f.src=${JSON.stringify(pathToFileURL(secret).href)};document.body.append(f);await new Promise(r=>setTimeout(r,200));say('file read: '+f.contentDocument.body.textContent)}}catch{say('file closed to '+how)}
 try{localStorage.x=1;say('storage open')}catch{say('storage closed')}
};
const start=Math.random();tries().finally(()=>setInterval(()=>parent.postMessage({told,start},'*'),100))`)}`;
const HOSTILE = `"'><img src=x onerror="window.pwned=1"><svg onload="window.pwned=1"><script>window.pwned=1</script>`;

const settle = (ms: number) => Bun.sleep(ms);
const note = (question: string, text = "Text.") => `---\nstatus: open\nupdated: 2026-12-23\nnext: x\nquestion: ${question}\nverdict: none\nsource: made up\n---\n# ${text}\n\n${text}\n`;

describe.skipIf(!hasChrome)("the gallery in Chrome", () => {
  beforeAll(async () => {
    const http = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch(request) {
        const [, mode, name] = /^\/(\w+)\/(\w+)/.exec(new URL(request.url).pathname) ?? [];
        if (mode && name) asked[mode as Mode].add(name);
        return new Response("<h1>out</h1>", { headers: { "content-type": "text/html", "access-control-allow-origin": "*" } });
      },
    });
    const stuns = {} as Record<Mode, ReturnType<typeof createSocket>>;
    for (const mode of ["bare", "alone", "gallery"] as const) {
      stuns[mode] = createSocket("udp4").on("message", () => asked[mode].add("webrtc"));
      await new Promise<void>((done) => stuns[mode].bind(0, "127.0.0.1", done));
    }
    const built = (mode: Mode) =>
      Object.entries(PAGES).map(([name, make]) => [
        name,
        // Chrome sends every name under .localhost to this computer, so nothing here leaves it.
        `<!doctype html><title>${name}</title><body>${make((to) => `http://${mode}-${to}.localhost:${http.port}/${mode}/${to}`, { http: http.port!, stun: stuns[mode].address().port })}`,
      ] as const);

    for (const mode of ["bare", "alone"] as const) {
      mkdirSync(join(home, mode));
      const load = async ([name, html]: readonly [string, string]) => {
        const file = join(home, mode, `${name}.html`);
        writeFileSync(file, mode === "alone" ? prepare(html) : html);
        await Promise.race([open().navigate(pathToFileURL(file).href).catch(() => {}), settle(4000)]);
      };
      // Chrome starts one prerender at a time, and drops the ones that come too close to it.
      const isSlow = ([name]: readonly [string, string]) => name.endsWith("prerender");
      for (const one of built(mode).filter(isSlow)) {
        await load(one);
        await settle(800);
      }
      await Promise.all(built(mode).filter((one) => !isSlow(one)).map(load));
    }

    const folder = join(home, "mission", "artifacts");
    mkdirSync(folder, { recursive: true });
    writeFileSync(secret, "SECRET");
    writeFileSync(join(folder, "..", "mission.md"), `# ${HOSTILE}\n`);
    writeFileSync(join(folder, "reporter-a.md"), note("Which?", `${HOSTILE}${" and a long title".repeat(8)}`));
    writeFileSync(join(folder, "reporter-a.html"), REPORTER);
    for (const [name, html] of built("gallery")) {
      writeFileSync(join(folder, `${name}.md`), note("Which?"));
      writeFileSync(join(folder, `${name}.html`), html);
    }
    const { path } = show(folder, () => {});
    const view = open();
    const address = pathToFileURL(path).href;
    await view.navigate(address);
    await view.evaluate(`(window.heard={told:[],starts:new Set()},addEventListener('message',e=>{heard.told=e.data.told;heard.starts.add(e.data.start)}))`);
    await settle(2500);
    said = await view.evaluate<string[]>("heard.told");
    after = await view.evaluate<typeof after>(`({address:location.href,tabs:0,title:document.title,pwned:'pwned' in window,
      pictures:document.querySelectorAll('img,script,object,embed,link,[onload],[onerror]').length,frames:document.querySelectorAll('iframe').length,
      warning:document.querySelector('.note').textContent,labels:[...document.querySelectorAll('.v .foot')].map(v=>v.textContent)})`);
    after.address = after.address === address ? "the gallery" : after.address;
    const { targetInfos } = await view.cdp<{ targetInfos: { type: string; url: string }[] }>("Target.getTargets");
    after.tabs = targetInfos.filter((one) => one.type === "page" && one.url.includes("/gallery/")).length;
    await view.evaluate(`(location.hash='full-reporter-a',0)`);
    await settle(400);
    large = await view.evaluate<typeof large>(`(()=>{const f=document.querySelector('#full-reporter-a iframe').getBoundingClientRect();
      return {width:f.width,height:f.height,label:document.querySelector('#full-reporter-a .full').textContent,labelWidth:document.querySelector('#full-reporter-a .full span').getBoundingClientRect().width,starts:heard.starts.size}})()`);

    for (const [name, first] of [["open", ""], ["outdated", "\n- 2026-12-23: Outdated: orders.html changed\n"]] as const) {
      const side = join(home, name, "artifacts");
      mkdirSync(side, { recursive: true });
      writeFileSync(join(side, "..", "mission.md"), "# Side by side\n");
      const long = "A description that takes more than one line in a card, because it says a lot about the version. ".repeat(3);
      writeFileSync(join(side, "x-a.md"), note("Which?", long).replace("verdict: none", first ? "verdict: outdated" : "verdict: none") + first);
      writeFileSync(join(side, "x-b.md"), note("Which?", "Short."));
      for (const file of ["x-a.html", "x-b.html"]) writeFileSync(join(side, file), "<p>page</p>");
      await view.navigate(pathToFileURL(show(side, () => {}).path).href);
      rows[name] = await view.evaluate<(typeof rows)[string]>(`(()=>{const at=(q,edge='top')=>[...document.querySelectorAll(q)].map(e=>Math.round(e.getBoundingClientRect()[edge]));
        return {titles:at('.v h2'),frames:at('.v .frame'),feet:at('.v .foot'),gap:Math.min(...at('.v .frame').map((top,i)=>top-at('.v .name','bottom')[i]))}})()`);
    }

    await Promise.race([view.cdp("Browser.close").catch(() => {}), settle(2000)]);
    // Chrome writes the end of its network log while it closes.
    for (const until = Date.now() + 5000; !readFileSync(netLog, "utf8").trimEnd().endsWith("}") && Date.now() < until; ) await settle(100);
    for (const [, mode, name] of readFileSync(netLog, "utf8").matchAll(/(bare|alone|gallery)-(\w+)\.localhost/g)) knocked[mode as Mode].add(name!);
    http.stop(true);
    for (const stun of Object.values(stuns)) stun.close();
  }, 60_000);

  test("notices each way out when nothing holds a page back", () => {
    const seen = new Set([...asked.bare, ...knocked.bare]);
    expect(Object.keys(PAGES).filter((name) => !seen.has(name))).toEqual([]);
  });

  test("the label holds: no ordinary request leaves the gallery, not even a look-up of the name", () => {
    expect(Object.keys(REQUESTS).filter((name) => asked.gallery.has(name) || knocked.gallery.has(name))).toEqual([]);
  });

  test("no page moves the frame or the tab to an address, or opens a tab", () => {
    expect(Object.keys(MOVES).filter((name) => asked.gallery.has(name))).toEqual([]);
    expect([after.address, after.tabs]).toEqual(["the gallery", 0]);
  });

  test("the only ways out of the gallery are the known ones, and the gallery warns of them", () => {
    expect([...asked.gallery].filter((name) => !KNOWN.asks.includes(name))).toEqual([]);
    expect([...knocked.gallery].filter((name) => !KNOWN.knocks.includes(name))).toEqual([]);
    expect(after.warning).toBe(WARNING);
    expect(after.labels.filter((text) => !text.includes(LABEL.page))).toEqual([]);
  });

  test("a prepared page that is opened by itself makes no ordinary request either, but can move to an address", () => {
    expect(Object.keys(REQUESTS).filter((name) => asked.alone.has(name))).toEqual([]);
    expect(asked.alone.has("move")).toBe(true);
  });

  test("in the gallery a page works, and reads neither the gallery nor a file nor storage", () => {
    expect(said).toEqual(["button works", "anchor works", "gallery closed", "file closed to fetch", "file closed to frame", "storage closed"]);
  });

  test("the text of a note runs nothing and adds nothing to the gallery", () => {
    expect([after.pwned, after.pictures, after.frames]).toEqual([false, 0, Object.keys(PAGES).length + 1]);
    expect(after.title).toBe("mission: Mission gallery");
  });

  test("the previews of versions side by side begin and end on the same line, also when only one has a verdict", () => {
    for (const { titles, frames, feet } of Object.values(rows)) {
      expect([frames.length, feet.length]).toEqual([2, 2]);
      expect([titles[1], frames[1], feet[1]]).toEqual([titles[0], frames[0], feet[0]]);
    }
    // Without a verdict, no empty row stands between the words and the preview.
    expect(rows.open!.gap).toBe(16);
  });

  test("a version fills the window without starting again, and still has its label", () => {
    expect(large.width).toBe(1200);
    expect(large.height).toBeGreaterThan(650);
    expect(large.label).toContain(LABEL.page);
    // A long title once squeezed the label to nothing, and its letters pushed the page out of the window.
    expect(large.labelWidth).toBeGreaterThan(200);
    expect(large.starts).toBe(1);
  });
});

afterAll(() => {
  Bun.WebView.closeAll();
  rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});
