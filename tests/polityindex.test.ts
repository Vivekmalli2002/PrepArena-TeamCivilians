import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const idx = JSON.parse(readFileSync("data/polity-index.json", "utf8")) as {
  units: { no: number; title: string; page: number }[];
  chapters: { no: number; name: string; lk: number; page: number; unit: number }[];
};
const rules = (JSON.parse(readFileSync("data/chapter-groups.json", "utf8")).polity as { chapter: string; match: string }[]);

describe("Polity practice-order index (Indian Polity 360°, Group-II Units 6–10)", () => {
  it("has the 95 chapters in five units, in order", () => {
    expect(idx.units.map((u) => u.no)).toEqual([6, 7, 8, 9, 10]);
    expect(idx.chapters.map((c) => c.no)).toEqual(Array.from({ length: 95 }, (_, i) => i + 1));
    expect(idx.chapters.find((c) => c.no === 92)).toMatchObject({ name: "Panchayati Raj", lk: 39, unit: 10 });
    expect(idx.chapters.find((c) => c.no === 21)).toMatchObject({ name: "President", unit: 7 });
    const pages = idx.chapters.map((c) => c.page);
    expect(pages).toEqual([...pages].sort((a, b) => a - b));
  });
  it("groups a chapter 'Ch <n> · …' under the unit the index puts it in", () => {
    for (const c of idx.chapters) {
      const hit = rules.find((r) => new RegExp(r.match).test(`Ch ${c.no} · ${c.name} (LK ${c.lk})`));
      expect(hit?.chapter.startsWith(`Unit ${c.unit} ·`), `chapter ${c.no} ${c.name}`).toBe(true);
    }
  });
});
