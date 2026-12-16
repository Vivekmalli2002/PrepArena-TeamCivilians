import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { available, CBRT_DAILY, cbrtKeyPrefix, cbrtTest, doneToday, parseCbrt, unitsOf } from "@/lib/cbrt";

const all = parseCbrt(JSON.parse(readFileSync("public/data/cbrt.json", "utf8")));
const items = all.filter((x) => x.subject === "Polity"); // the Polity tests below; Geography has its own block at the end
const base = { pyq: true, expected: true, order: "shuffle" as const, mode: "exam" as const, minutes: 150, schemeId: "appsc", day: "2026-12-14", title: "CBRT Practice" };

describe("CBRT practice", () => {
  it("lists Polity Units 6–10 in order, with their questions (164 previous-year) and Unit 10's chapters in the order of the practice index", () => {
    const u = unitsOf(items);
    expect(u.map((x) => [x.unit.split(" · ")[0], x.count, x.pyqs])).toEqual([
      ["Unit 6", 75, 29],
      ["Unit 7", 82, 24],
      ["Unit 8", 90, 42],
      ["Unit 9", 244, 37],
      ["Unit 10", 337, 32],
    ]);
    expect(u.every((x) => x.subject === "Polity")).toBe(true);
    const u10 = u[4];
    expect(u10.chapters.map((c) => c.count)).toEqual([21, 183, 73, 32, 28]);
    expect(u10.chapters.map((c) => c.name.slice(0, 6))).toEqual(["Unit 1", "Ch 92 ", "Ch 93 ", "Ch 94 ", "Ch 95 "]);
    // every other unit's chapters run in the order of the index (Ch 1, 2, 3 …), and the "other questions" bucket comes last
    for (const x of u.slice(0, 4)) {
      const nos = x.chapters.map((c) => Number(/^Ch ([\d.]+) ·/.exec(c.name)![1]));
      expect(nos).toEqual([...nos].sort((a, b) => a - b));
    }
    expect(CBRT_DAILY).toEqual({ min: 150, max: 200 });
  });
  it("builds a set of the asked size, from the chosen chapters, as a TCS-style exam", () => {
    const cfg = cbrtTest({ ...base, pool: items, count: 150 }, {}, 1)!;
    expect(cfg.kind).toBe("cbrt");
    expect(cfg.qids).toHaveLength(150);
    expect(new Set(cfg.qids).size).toBe(150);
    expect(cfg.mode).toBe("exam");
    expect(cfg.durationSec).toBe(150 * 60);
    expect(cfg.key.startsWith(cbrtKeyPrefix("2026-12-14"))).toBe(true);
    const ch = unitsOf(items)[4].chapters[2].name; // Unit 10, Chapter 40
    const only = cbrtTest({ ...base, pool: items.filter((x) => x.chapter === ch), count: 500 }, {}, 2)!;
    expect(only.qids).toHaveLength(73); // never more than are available
  });
  it("can use only the previous-year or only the expected questions, in book order or shuffled", () => {
    expect(available(items, true, false)).toHaveLength(164);
    expect(available(items, false, true)).toHaveLength(664);
    expect(available(items, false, false)).toHaveLength(0);
    expect(cbrtTest({ ...base, pool: items, count: 10, pyq: false, expected: false }, {})).toBeNull();
    const book = cbrtTest({ ...base, pool: items, count: 60, order: "book" }, {})!;
    const at = new Map(items.map((x) => [x.id, x.chapterNo * 1000 + x.no]));
    const seq = book.qids.map((id) => at.get(id)!);
    expect(seq).toEqual([...seq].sort((a, b) => a - b)); // chapters in the order of the index, questions in book order inside a chapter
  });
  it("prefers questions not seen before and untimed practice has no clock", () => {
    const seen = Object.fromEntries(items.slice(0, 200).map((x) => [x.id, { n: 1, c: 1, last: 1 }]));
    const cfg = cbrtTest({ ...base, pool: items, count: 100, mode: "practice" }, seen as never)!;
    expect(cfg.durationSec).toBe(0);
    const unseen = new Set(items.slice(200).map((x) => x.id));
    expect(cfg.qids.filter((id) => unseen.has(id)).length).toBe(100);
  });
  it("counts today's CBRT questions for the daily bar", () => {
    const a = (key: string, n: number) => ({ config: { key, qids: Array.from({ length: n }, (_, i) => i) } });
    expect(doneToday([a("cbrt:2026-12-14:1", 150), a("cbrt:2026-12-14:2", 20), a("cbrt:2026-12-13:3", 99), a("custom:x", 40)], "2026-12-14")).toBe(170);
  });
});

describe("Polity question bank", () => {
  it("shows the new Unit 6–10 bank (with PYQ marks) and none of the retired old Polity questions", () => {
    const index = JSON.parse(readFileSync("public/data/index.json", "utf8")) as { topics: { subject: string; qids: number[]; all: number[] }[] };
    const polity = index.topics.filter((t) => t.subject === "polity");
    expect(polity.reduce((n, t) => n + t.qids.length, 0)).toBe(828);
    expect(polity.reduce((n, t) => n + t.all.length, 0)).toBeGreaterThan(1300); // the retired ones stay in the files
    expect(items.filter((x) => x.pyq)).toHaveLength(164);
  });
});

describe("Geography question bank in CBRT practice", () => {
  it("lists the book's 12 units in order, each with its parts in the book's order", () => {
    const g = unitsOf(all).filter((x) => x.subject === "Geography");
    expect(g.map((x) => [x.unit.split(" · ")[0], x.count, x.pyqs])).toEqual([
      ["Unit 1", 57, 6], ["Unit 2", 84, 19], ["Unit 3", 72, 15], ["Unit 4", 46, 6], ["Unit 5", 80, 18], ["Unit 6", 90, 39],
      ["Unit 7", 98, 16], ["Unit 8", 101, 24], ["Unit 9", 59, 13], ["Unit 10", 66, 29], ["Unit 11", 47, 3], ["Unit 12", 17, 0],
    ]);
    for (const [i, x] of g.entries()) {
      const nos = x.chapters.map((c) => Number(/^\d+\.(\d+) /.exec(c.name)![1]));
      expect(nos, x.unit).toEqual([...nos].sort((a, b) => a - b));
      expect(x.chapters.every((c) => c.name.startsWith(`${i + 1}.`)), x.unit).toBe(true);
    }
  });
  it("builds a previous-year-only Geography set from one unit", () => {
    const pool = all.filter((x) => x.subject === "Geography" && x.unit.startsWith("Unit 6 "));
    const t = cbrtTest({ ...base, pool, count: 500, expected: false }, {}, 3)!;
    expect(t.qids).toHaveLength(39);
  });
});

describe("Economy question bank in CBRT practice", () => {
  it("lists the book's 12 units in order, each with its parts in the book's order", () => {
    const e = unitsOf(all).filter((x) => x.subject === "Economy");
    expect(e.map((x) => [x.unit.split(" · ")[0], x.count, x.pyqs])).toEqual([
      ["Unit 1", 79, 26], ["Unit 2", 70, 19], ["Unit 3", 68, 17], ["Unit 4", 58, 16], ["Unit 5", 80, 29], ["Unit 6", 58, 16],
      ["Unit 7", 50, 13], ["Unit 8", 51, 10], ["Unit 9", 53, 12], ["Unit 10", 55, 14], ["Unit 11", 63, 19], ["Unit 12", 21, 0],
    ]);
    for (const [i, x] of e.entries()) {
      const nos = x.chapters.map((c) => Number(/^\d+\.(\d+) /.exec(c.name)![1]));
      expect(nos, x.unit).toEqual([...nos].sort((a, b) => a - b));
      expect(x.chapters.every((c) => c.name.startsWith(`${i + 1}.`)), x.unit).toBe(true);
    }
  });
  it("builds a previous-year-only Economy set from one unit", () => {
    const pool = all.filter((x) => x.subject === "Economy" && x.unit.startsWith("Unit 5 "));
    const t = cbrtTest({ ...base, pool, count: 500, expected: false }, {}, 3)!;
    expect(t.qids).toHaveLength(29);
  });
});
