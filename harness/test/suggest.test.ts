import { afterAll, describe, expect, test } from "bun:test";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GLOSSARY_FILE, LAYERS_FILE, TAXONOMY_FILE } from "../src/core/paths";
import { parseRegistry } from "../src/lint/taxonomy";
import { openStore, setMeta } from "../src/store/db";
import { simhash } from "../src/store/fingerprint";
import { accept, addCapability, defer, reject } from "../src/suggest/accept";
import { allCandidates, ingest, type Incoming, rankCandidates, rankGaps, score, scopeBar, storeCandidates } from "../src/suggest/candidates";
import { externalCandidates, scanExternal } from "../src/suggest/external";

const tmp = mkdtempSync(join(tmpdir(), "harness-suggest-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const NOW = Date.parse("2026-12-10T00:00:00Z");
const DOMAINS = ["authoring", "language", "inquiry", "planning", "thinking"];
const OWN = [{ name: "authoring-check-skill", description: "Checks a skill. Use when a skill needs lint findings and an eval verdict, or a fix order." }];
const registry = (layers: string, taxonomy: string) => parseRegistry(readFileSync(layers, "utf8"), readFileSync(taxonomy, "utf8"));
const taxonomy = () => registry(LAYERS_FILE, TAXONOMY_FILE).taxonomy!;
const manual = (text: string): Incoming => ({ origin: "manual", key: `manual:${simhash(text)}`, title: text, text, support: 0 });

/** Copies of the repo's taxonomy.yaml and GLOSSARY.md, so accept can write. */
function files() {
  const dir = mkdtempSync(join(tmp, "files-"));
  copyFileSync(TAXONOMY_FILE, join(dir, "taxonomy.yaml"));
  copyFileSync(LAYERS_FILE, join(dir, "layers.yaml"));
  copyFileSync(GLOSSARY_FILE, join(dir, "GLOSSARY.md"));
  return { layersFile: join(dir, "layers.yaml"), taxonomyFile: join(dir, "taxonomy.yaml"), glossaryFile: join(dir, "GLOSSARY.md") };
}

describe("sources and dedupe", () => {
  test("another process cannot write between what this reads and what it writes", () => {
    const path = join(mkdtempSync(join(tmp, "ingest-")), "store.sqlite");
    const [db, other] = [openStore(path), openStore(path)];
    other.run("PRAGMA busy_timeout = 0");
    let refused: unknown;
    const idea: Incoming = {
      ...manual("plan a weekly meal menu"),
      // Asked for after the first read, for the row. A write that got in here would end this with SQLITE_BUSY_SNAPSHOT.
      get title() {
        try {
          setMeta(other, "import", "x");
        } catch (err) {
          refused = (err as { code?: string }).code;
        }
        return "menu";
      },
    };
    expect(ingest(db, [idea], OWN, DOMAINS, NOW)).toMatchObject({ added: 1 });
    expect(refused).toBe("SQLITE_BUSY");
    other.close();
    db.close();
  });

  test("a manual idea is added; a near twin merges; one that an own skill covers goes to the Improvement Loop", () => {
    const db = openStore(":memory:");
    expect(ingest(db, [manual("Summarize meeting transcripts into decisions and owners")], OWN, DOMAINS, NOW)).toMatchObject({ added: 1 });
    expect(ingest(db, [manual("Turn meeting transcripts into decisions with owners, please")], OWN, DOMAINS, NOW)).toMatchObject({ merged: 1 });
    expect(ingest(db, [manual("Give me lint findings and an eval verdict for my skill")], OWN, DOMAINS, NOW)).toMatchObject({ toImprovement: 1 });
    const all = allCandidates(db);
    expect(all.map((c) => c.status).sort()).toEqual(["candidate", "improvement"]);
    expect(all.find((c) => c.status === "improvement")!.collision).toBe("authoring-check-skill");
    db.close();
  });

  test("Store workflows become candidates, and an external twin of one adds a source", () => {
    const db = openStore(":memory:");
    db.query("INSERT INTO uncovered_patterns (pattern, support_sessions, support_occurrences, first_seen_at, last_seen_at) VALUES ('Grep,Read,Edit,Bash', 8, 20, 0, 0)").run();
    expect(ingest(db, storeCandidates(db), OWN, DOMAINS, NOW)).toMatchObject({ added: 1 });
    expect(ingest(db, storeCandidates(db), OWN, DOMAINS, NOW)).toMatchObject({ added: 0, merged: 1 });
    expect(allCandidates(db)[0]).toMatchObject({ origin: "store", support: 8, paraphrase: null });
    db.close();
  });

  test("an external scan keeps only unmatched skills, and stores no description", async () => {
    const reader = {
      async tree() {
        return ["skills/meeting-notes/SKILL.md", "skills/lint-helper/SKILL.md", "README.md"];
      },
      async file(_repo: string, path: string) {
        return path.includes("meeting")
          ? "---\nname: meeting-notes\ndescription: Summarizes meeting transcripts into decisions. Use when a meeting ended, or when owners are unclear.\n---\nSECRET BODY"
          : "---\nname: lint-helper\ndescription: Lints skills. Use when a skill needs lint findings and an eval verdict.\n---\nbody";
      },
    };
    const found = await scanExternal(["https://github.com/someone/corpus"], reader, OWN, taxonomy());
    expect(found.map((f) => f.name)).toEqual(["meeting-notes"]);
    expect(found[0]!.url).toBe("https://github.com/someone/corpus/blob/HEAD/skills/meeting-notes/SKILL.md");
    expect(JSON.stringify(found)).not.toContain("Summarizes meeting");
    const db = openStore(":memory:");
    ingest(db, externalCandidates(found), OWN, DOMAINS, NOW);
    expect(allCandidates(db)[0]).toMatchObject({ origin: "external", paraphrase: null, url: found[0]!.url });
    db.close();
  });
});

describe("ranking", () => {
  test("support, a 30-day half-life, a boost per source; manual ideas take the median", () => {
    const base = { origin: "store" as const, sources: ["store" as const], support: 8, lastSeenAt: NOW };
    const c = (over: object) => ({ ...base, ...over }) as Parameters<typeof score>[0];
    expect(score(c({}), 4, 30, NOW)).toBe(8);
    expect(score(c({ lastSeenAt: NOW - 30 * 86_400_000 }), 4, 30, NOW)).toBeCloseTo(4, 5);
    expect(score(c({ sources: ["store", "external"] }), 4, 30, NOW)).toBe(12);
    expect(score(c({ origin: "manual", sources: ["manual"], support: 0 }), 4, 30, NOW)).toBe(4);
  });

  test("review lists open candidates with a proposed Domain, and open Gaps", () => {
    const db = openStore(":memory:");
    ingest(db, [manual("critique a plan and find its weakest assumptions")], OWN, DOMAINS, NOW);
    const ranked = rankCandidates(db, taxonomy(), 30, NOW);
    expect(ranked).toHaveLength(1);
    expect(ranked[0]).toMatchObject({ proposedDomain: "thinking", proposedName: "thinking-critique-plan" });
    // The repo may have no Gap left, so the test reopens one capability as a Gap.
    const t = taxonomy();
    const gapped = { ...t, domains: t.domains.map((d) => ({ ...d, capabilities: d.capabilities.map((x) => (x.name === "thinking-critique-idea" ? { ...x, status: "planned" as const } : x)) })) };
    expect(rankGaps(db, gapped)[0]!.name).toBe("thinking-critique-idea");
    db.close();
  });
});

describe("review actions", () => {
  test("an accepted candidate adds one planned capability", () => {
    const db = openStore(":memory:");
    ingest(db, [manual("Summarize meeting transcripts into decisions and owners")], OWN, DOMAINS, NOW);
    const id = allCandidates(db)[0]!.id;
    const f = files();
    const before = taxonomy().domains.flatMap((d) => d.capabilities).length;
    // "summarize" is not on the closed verb list, so the scope bar refuses the name.
    expect(accept(db, { id, name: "planning-summarize-meeting", deliverable: "decisions and owners from a meeting transcript", own: OWN, ...f })).toMatchObject({ ok: false });
    expect(accept(db, { id, name: "planning-record-meeting", deliverable: "decisions and owners from a meeting transcript", own: OWN, ...f })).toEqual({ ok: true });
    const after = registry(f.layersFile, f.taxonomyFile).taxonomy!;
    const caps = after.domains.flatMap((d) => d.capabilities);
    expect(caps).toHaveLength(before + 1);
    expect(caps.find((c) => c.name === "planning-record-meeting")).toMatchObject({ status: "planned", deliverable: "decisions and owners from a meeting transcript" });
    expect(allCandidates(db)[0]).toMatchObject({ status: "accepted", paraphrase: "decisions and owners from a meeting transcript" });
    expect(readFileSync(f.glossaryFile, "utf8")).toBe(readFileSync(GLOSSARY_FILE, "utf8"));
    db.close();
  });

  test("a candidate that fits no Skill Domain adds a planned Skill Domain, its Layer and its Glossary term", () => {
    const db = openStore(":memory:");
    ingest(db, [manual("plan a weekly meal menu")], OWN, DOMAINS, NOW);
    const f = files();
    const id = allCandidates(db)[0]!.id;
    expect(accept(db, { id, name: "cooking-chart-menu", deliverable: "a weekly menu", own: OWN, ...f }).ok).toBe(false);
    expect(accept(db, { id, name: "cooking-chart-menu", deliverable: "a weekly menu", concern: "Food and meals.", own: OWN, ...f }).ok).toBe(false);
    expect(accept(db, { id, name: "cooking-chart-menu", deliverable: "a weekly menu", concern: "Food and meals.", layer: 2, own: OWN, ...f })).toEqual({ ok: true });
    const d = registry(f.layersFile, f.taxonomyFile).taxonomy!.domains.find((x) => x.id === "cooking")!;
    expect(d).toMatchObject({ status: "planned", layer: 2, concern: "Food and meals." });
    expect(d.capabilities.map((c) => c.name)).toEqual(["cooking-chart-menu"]);
    expect(readFileSync(f.glossaryFile, "utf8")).toContain("**cooking**:\nThe Skill Domain of food and meals.");
    db.close();
  });

  test("a rejected candidate never leaves the Store, and stays rejected until its support doubles", () => {
    const db = openStore(":memory:");
    const f = files();
    const before = readFileSync(f.taxonomyFile, "utf8");
    const idea = manual("Summarize meeting transcripts into decisions and owners");
    ingest(db, [idea], OWN, DOMAINS, NOW);
    const id = allCandidates(db)[0]!.id;
    expect(reject(db, id, "tied to one employer")).toBe(true);
    expect(rankCandidates(db, taxonomy(), 30, NOW)).toEqual([]);
    expect(accept(db, { id, name: "planning-record-meeting", deliverable: "x y", own: OWN, ...f }).ok).toBe(false);
    expect(readFileSync(f.taxonomyFile, "utf8")).toBe(before);
    expect(ingest(db, [idea], OWN, DOMAINS, NOW)).toMatchObject({ stillRejected: 1 });

    db.query("INSERT INTO uncovered_patterns (pattern, support_sessions, support_occurrences, first_seen_at, last_seen_at) VALUES ('Read,Edit,Bash', 6, 9, 0, 0)").run();
    ingest(db, storeCandidates(db), OWN, DOMAINS, NOW);
    const wf = allCandidates(db).find((c) => c.origin === "store")!;
    reject(db, wf.id, "too generic");
    db.run("UPDATE uncovered_patterns SET support_sessions = 11");
    expect(ingest(db, storeCandidates(db), OWN, DOMAINS, NOW)).toMatchObject({ stillRejected: 1 });
    db.run("UPDATE uncovered_patterns SET support_sessions = 12");
    expect(ingest(db, storeCandidates(db), OWN, DOMAINS, NOW)).toMatchObject({ reopened: 1 });
    db.close();
  });

  test("defer hides a candidate until its date", () => {
    const db = openStore(":memory:");
    ingest(db, [manual("plan a weekly meal menu")], OWN, DOMAINS, NOW);
    defer(db, allCandidates(db)[0]!.id, 14, NOW);
    expect(rankCandidates(db, taxonomy(), 30, NOW + 86_400_000)).toHaveLength(0);
    expect(rankCandidates(db, taxonomy(), 30, NOW + 15 * 86_400_000)).toHaveLength(1);
    db.close();
  });
});

describe("scope bar", () => {
  test("each of the four reasons", () => {
    const t = taxonomy();
    const bar = (name: string, deliverable = "a weekly menu", extra = {}) => scopeBar({ name, deliverable, taxonomy: t, own: OWN, ...extra }).map((r) => r[0]);
    expect(bar("cooking-chart-menu")).toEqual(["1"]);
    expect(bar("thinking-critique-idea")).toEqual(["2"]);
    expect(bar("authoring-scope-thing", "lint findings and an eval verdict for a skill")).toEqual(["2"]);
    expect(bar("planning-chart-acme", "a map", { denylist: ["acme"] })).toEqual(["3"]);
    expect(bar("planning-cook-menu")).toEqual(["4"]);
    expect(bar("planning-chart-roadmap")).toEqual([]);
  });

  test("addCapability keeps the rest of the file", () => {
    const text = readFileSync(TAXONOMY_FILE, "utf8");
    const next = addCapability(text, "thinking-critique-plan", "the weak points of a plan");
    expect(next.split("\n").length).toBe(text.replace(/\r\n/g, "\n").split("\n").length + 3);
    const r = parseRegistry(readFileSync(LAYERS_FILE, "utf8"), next);
    expect([...r.layerErrors, ...r.taxonomyErrors]).toEqual([]);
  });
});
