import { describe, expect, it } from "vitest";
import type { CbrtItem } from "@/lib/cbrt";
import { chaptersByUnit, pendingDays, practiceChapters, practicePool, practicePoolMany, practiceSubjects } from "@/lib/practice";

const it_ = (id: number, subject: string, unit: string, chapter: string, chapterNo: number, pyq = false): CbrtItem => ({ id, subject, unit, chapter, part: "", no: id, pyq, stars: 1, chapterNo });
const items = [
  it_(1, "Polity", "Unit 10 · Local Government", "Ch 92", 92),
  it_(2, "Polity", "Unit 2 · Rights", "Ch 5", 5, true),
  it_(3, "Polity", "Unit 2 · Rights", "Ch 5", 5),
  it_(4, "Polity", "Unit 2 · Rights", "Ch 4", 4),
  it_(5, "Economy", "Unit 1 · Basics", "1.1 A", 1),
];

describe("practice index", () => {
  it("lists subjects and chapters in index order (unit number, then chapter)", () => {
    expect(practiceSubjects(items)).toEqual(["Economy", "Polity"]);
    const ch = practiceChapters(items, "Polity");
    expect(ch.map((c) => c.chapter)).toEqual(["Ch 4", "Ch 5", "Ch 92"]);
    expect(ch[1]).toMatchObject({ count: 2, pyqs: 1 });
    expect(chaptersByUnit(ch).map((g) => g.unit)).toEqual(["Unit 2 · Rights", "Unit 10 · Local Government"]);
  });

  it("pools a chapter or the whole subject", () => {
    expect(practicePool(items, "Polity", "Ch 5").map((x) => x.id)).toEqual([2, 3]);
    expect(practicePool(items, "Polity", "")).toHaveLength(4);
  });

  it("pools several chapters at once", () => {
    expect(practicePoolMany(items, "Polity", ["Ch 4", "Ch 92"]).map((x) => x.id)).toEqual([1, 4]);
    expect(practicePoolMany(items, "Polity", [])).toHaveLength(4);
  });

  it("finds past days not marked complete, never today", () => {
    expect(pendingDays("2026-12-17", "2026-12-20", (d) => d === "2026-12-18")).toEqual(["2026-12-17", "2026-12-19"]);
    expect(pendingDays("2026-12-20", "2026-12-20", () => false)).toEqual([]);
  });
});
