import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { chapterCards, factKey, loadFacts, setFactsFetcher, type FactBook } from "@/lib/facts";
import { makeBackup, parseBackup } from "@/lib/backup";
import { useApp } from "@/lib/store";

const index = JSON.parse(readFileSync("data/polity-index.json", "utf8")) as { chapters: { no: number; name: string; unit: number }[] };
let book: FactBook;
beforeAll(async () => {
  setFactsFetcher(async () => JSON.parse(readFileSync("public/data/facts-polity.json", "utf8")));
  book = await loadFacts();
});

describe("Polity 360° facts (Learn → Facts)", () => {
  it("has every chapter of the index, in order, with its unit", () => {
    expect(book.chapters.map((c) => c.no)).toEqual(index.chapters.map((c) => c.no));
    for (const c of book.chapters) {
      const i = index.chapters.find((x) => x.no === c.no)!;
      expect(c.unit).toBe(i.unit);
      expect(c.name.replace(/\s+/g, " ")).toBe(i.name.replace(/\s+/g, " "));
    }
    expect(Object.keys(book.units ?? {})).toEqual(["6", "7", "8", "9", "10"]);
  });

  it("every chapter has facts, each one a single readable line", () => {
    let points = 0;
    let rows = 0;
    for (const c of book.chapters) {
      const cards = chapterCards(c);
      expect(cards.length, `chapter ${c.no}`).toBeGreaterThan(0);
      for (const f of cards) {
        expect(f.text.length).toBeGreaterThan(2);
        expect(f.text.length).toBeLessThan(500);
        expect(f.text).not.toMatch(/Indian Polity 360°/);
        if (f.kind === "p") points++;
        else rows++;
      }
    }
    expect(points).toBeGreaterThan(1300);
    expect(rows).toBeGreaterThan(1500);
  });

  it("keeps the book's own order and unique keys; the tables switch drops the table rows only", () => {
    const c = book.chapters[0];
    const all = chapterCards(c);
    expect(new Set(all.map((x) => x.key)).size).toBe(all.length);
    expect(all[0].key).toBe(factKey(1, 1));
    expect(all[0].text).toMatch(/^British came to India in 1608/);
    const pointsOnly = chapterCards(c, false);
    expect(pointsOnly.every((x) => x.kind === "p")).toBe(true);
    expect(pointsOnly.length).toBeLessThanOrEqual(all.length);
    // a point is never split from the line it wraps onto, and hyphenated wraps are rejoined
    const all2 = book.chapters.flatMap((x) => chapterCards(x));
    expect(all2.some((x) => /Governor-General/.test(x.text))).toBe(true);
    expect(all2.some((x) => /Governor- General/.test(x.text))).toBe(false);
  });

  it("table rows read as one line each (Chapter 43: doctrine ↔ case)", () => {
    const c = book.chapters.find((x) => x.no === 43)!;
    const texts = chapterCards(c).map((x) => x.text);
    expect(texts.some((t) => /^Basic structure — Meaning: .*Kesavananda Bharati \(1973\)/.test(t))).toBe(true);
  });

  it("marks persist and are in the backup", () => {
    useApp.getState().markFact("1.1", 1);
    useApp.getState().markFact("1.2", 2);
    expect(useApp.getState().factMarks).toEqual({ "1.1": 1, "1.2": 2 });
    const b = JSON.stringify(makeBackup(useApp.getState() as never));
    const back = parseBackup(b);
    expect(back.factMarks).toEqual({ "1.1": 1, "1.2": 2 });
    useApp.getState().markFact("1.1", null);
    expect(useApp.getState().factMarks).toEqual({ "1.2": 2 });
    // rubbish in a backup is dropped
    const bad = JSON.parse(b);
    bad.data.factMarks = { "1.1": 3, "x": 1 };
    expect(parseBackup(JSON.stringify(bad)).factMarks).toEqual({ x: 1 });
    useApp.getState().resetAll();
  });
});
