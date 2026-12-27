// Retakes the README's two pictures of the skill map, light and dark, from the page that /lucid:inventory opens.
//
//   bun run pictures
//
// Run it when layers.yaml changes, or the look of the map does (docs/spec.md, section 13.2). It needs Chrome or
// Chromium; BUN_CHROME_PATH names one that Bun does not find by itself. It writes nothing unless every Skill Domain of
// layers.yaml is in the picture, on its Layer.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LAYERS_FILE, PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR } from "../core/paths";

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

if (import.meta.main) {
  const registry = Bun.YAML.parse(readFileSync(LAYERS_FILE, "utf8")) as { id: string; layer: number }[];
  const layers = new Map(registry.map(({ id, layer }) => [id, layer]));
  const data = mkdtempSync(join(tmpdir(), "lucid-pictures-"));
  const server = Bun.spawn([process.execPath, "--cwd=/", join(SKILLS_DIR, "inventory-map-skills", "scripts", "browse.ts"), "serve", PLUGIN_ROOT, data], { stdio: ["ignore", "ignore", "inherit"] });
  let failed = false;
  try {
    const base = await address(data);
    const view = new Bun.WebView({ width: WIDTH, height: HEIGHT, backend: { type: "chrome", url: false } });
    const taken = [];
    for (const theme of ["light", "dark"] as const) taken.push({ theme, ...(await take(view, base, theme)) });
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
    }
  } finally {
    server.kill();
    await server.exited;
    Bun.WebView.closeAll();
    rmSync(data, { recursive: true, force: true });
  }
  process.exit(failed ? 1 : 0);
}
