// Retakes the README's pictures, light and dark: of the skill map, from the page that the inventory skill opens, and of
// the gallery, from the example in gallery-example/.
//
//   bun run pictures
//
// Run it when layers.yaml changes, or the look or the words of the map or the gallery do. It needs Chrome or
// Chromium; BUN_CHROME_PATH names one that Bun does not find by itself. It writes nothing unless every Skill Domain of
// layers.yaml is in the picture, on its Layer.
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { show } from "../plugins/lucid/skills/workspace/scripts/gallery";
import { LAYERS_FILE, PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR } from "./skills";

/** GitHub shows a README about 838 px wide. At this width the map still draws its links, and its names stay near their real size there. */
const WIDTH = 960;
const HEIGHT = 860;
const SCALE = 2;

type Card = { id: string; layer: string; cut: boolean };

/** What is wrong with a picture: Skill Domains that are absent, on another Layer, or with a cut-off name, and ones layers.yaml does not list. */
export function problems(cards: Card[], layers: Map<string, number>): string[] {
  const shown = new Map(cards.map((card) => [card.id, card]));
  return [
    ...[...layers].flatMap(([id, layer]) => {
      const card = shown.get(id);
      if (!card) return [`${id} is not in the picture`];
      if (card.layer !== `Layer ${layer}`) return [`${id} is on ${card.layer || "no Layer"}, not on Layer ${layer}`];
      return card.cut ? [`the name of ${id} is cut off`] : [];
    }),
    ...cards.filter((card) => !layers.has(card.id)).map((card) => `${card.id} is not in layers.yaml`),
  ];
}

/** Runs in the page: true once the overview is drawn with its own fonts. */
const READY = `document.fonts.status === 'loaded' && !!document.querySelector('.world.far .node')`;
/** Runs in the page: each card with the label of the band it lies in, or none when it is out of the frame. */
const CARDS = `(() => {
  const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
  const frame = document.querySelector('#vp').getBoundingClientRect(), bands = [...document.querySelectorAll('.band')];
  return [...document.querySelectorAll('.world.far .node')].map(card => {
    const at = card.getBoundingClientRect(), name = card.querySelector('.nm>span');
    const band = inside(at, frame) && bands.find(one => inside(at, one.getBoundingClientRect()));
    return { id: card.dataset.domain, layer: band ? band.textContent.trim() : '', cut: name.scrollWidth > name.clientWidth };
  });
})()`;

/** The address of the page's server once it has written its port file. */
async function address(data: string): Promise<string> {
  for (const until = Date.now() + 5000; Date.now() < until; await Bun.sleep(50)) {
    const file = readdirSync(data).find((name) => name.endsWith(".json"));
    try {
      if (file) return `http://127.0.0.1:${(JSON.parse(readFileSync(join(data, file), "utf8")) as { port: number }).port}/`;
    } catch {
      // Half written: look again.
    }
  }
  throw new Error("the page's server did not start within 5 seconds");
}

async function take(view: Bun.WebView, base: string, theme: "light" | "dark"): Promise<{ cards: Card[]; image: Buffer }> {
  await view.navigate(base);
  await view.evaluate(`(localStorage.setItem('sb-theme', '${theme}'), localStorage.setItem('sb-guide', 'off'))`);
  await view.navigate(`${base}graph`);
  for (const until = Date.now() + 10_000; !(await view.evaluate(READY)); await Bun.sleep(50)) {
    if (Date.now() > until) throw new Error("the map did not show within 10 seconds");
  }
  // The picture is of the map alone, without the buttons over it.
  await view.evaluate(`document.head.insertAdjacentHTML('beforeend', '<style>.zoom,.legend{display:none!important}</style>')`);
  const cards = await view.evaluate<Card[]>(CARDS);
  const clip = await view.evaluate<{ x: number; y: number; width: number; height: number }>(
    `(({ x, y, width, height }) => ({ x, y, width, height }))(document.querySelector('#vp').getBoundingClientRect())`,
  );
  const { data } = await view.cdp<{ data: string }>("Page.captureScreenshot", { format: "webp", quality: 90, clip: { ...clip, scale: SCALE } });
  return { cards, image: Buffer.from(data, "base64") };
}

/** The gallery of the example, whole. It follows the color scheme of the system, and its frames fill after it has loaded. */
async function takeGallery(view: Bun.WebView, url: string, theme: "light" | "dark"): Promise<Buffer> {
  await view.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
  await view.navigate(url);
  await view.evaluate("document.fonts.ready.then(() => true)");
  await Bun.sleep(1000);
  const { said, height } = await view.evaluate<{ said: string; height: number }>("({ said: document.body.innerText, height: document.documentElement.scrollHeight })");
  for (const part of ["A label on each late order", "Late orders at the top", "Say in the chat"]) if (!said.includes(part)) throw new Error(`the gallery does not show "${part}"`);
  const { data } = await view.cdp<{ data: string }>("Page.captureScreenshot", { format: "webp", quality: 90, captureBeyondViewport: true, clip: { x: 0, y: 0, width: WIDTH, height, scale: SCALE } });
  return Buffer.from(data, "base64");
}

if (import.meta.main) {
  const registry = Bun.YAML.parse(readFileSync(LAYERS_FILE, "utf8")) as { id: string; layer: number }[];
  const layers = new Map(registry.map(({ id, layer }) => [id, layer]));
  const data = mkdtempSync(join(tmpdir(), "lucid-pictures-"));
  const server = Bun.spawn([process.execPath, "--cwd=/", join(SKILLS_DIR, "inventory", "scripts", "browse.ts"), "serve", PLUGIN_ROOT, data], { stdio: ["ignore", "ignore", "inherit"] });
  let failed = false;
  try {
    const base = await address(data);
    const view = new Bun.WebView({ width: WIDTH, height: HEIGHT, backend: { type: "chrome", url: false } });
    const taken = [];
    for (const theme of ["light", "dark"] as const) taken.push({ theme, ...(await take(view, base, theme)) });
    // The script writes beside the notes, so it gets a copy. The folder's name is the name of the Mission in the picture.
    const mission = join(data, "late-orders");
    cpSync(join(import.meta.dir, "gallery-example"), mission, { recursive: true });
    const gallery = pathToFileURL(show(join(mission, "artifacts"), () => {}).path).href;
    const galleries = [];
    for (const theme of ["light", "dark"] as const) galleries.push({ theme, image: await takeGallery(view, gallery, theme) });
    view.close();
    const wrong = [...new Set(taken.flatMap(({ cards }) => problems(cards, layers)))];
    for (const one of wrong) console.error(`error: ${one}`);
    failed = wrong.length > 0;
    if (!failed) {
      for (const { theme, image } of taken) {
        const path = join("docs", "assets", `map-${theme}.webp`);
        await Bun.write(join(REPO_ROOT, path), image);
        console.log(`${path}: ${layers.size} Skill Domains, ${Math.round(image.length / 1024)} KB`);
      }
      for (const { theme, image } of galleries) {
        const path = join("docs", "assets", `gallery-${theme}.webp`);
        await Bun.write(join(REPO_ROOT, path), image);
        console.log(`${path}: ${Math.round(image.length / 1024)} KB`);
      }
    }
  } finally {
    server.kill();
    await server.exited;
    Bun.WebView.closeAll();
    rmSync(data, { recursive: true, force: true });
  }
  process.exit(failed ? 1 : 0);
}
