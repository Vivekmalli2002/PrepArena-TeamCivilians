import { describe, expect, it } from "vitest";
import type { CbrtItem } from "@/lib/cbrt";
import { answerQuality, chapterRecords, dailyPlan, recordOf, weakChapters } from "@/lib/tester";
import type { Attempt } from "@/lib/types";

const item = (id: number, subject: string, unit: string, chapter: string, no: number): CbrtItem => ({ id, subject, unit, chapter, part: "", no: id, pyq: false, stars: 1, chapterNo: no });
const items: CbrtItem[] = [];
let id = 1;
for (const s of ["Polity", "Economy", "Geography"]) for (let c = 1; c <= 3; c++) for (let q = 0; q < 6; q++) items.push(item(id++, s, "Unit 1 · X", `${s} ${c}`, c));

const at = (subject: string, chapter: string, correct: number, when = Date.now(), mode: "exam" | "practice" = "exam"): Attempt => {
  const qids = [1, 2, 3, 4];
  return { id: `${subject}${chapter}${when}`, finishedAt: when, config: { kind: "cbrt", key: `cbrt:d:${when}`, title: "t", mode, schemeId: "none", durationSec: 240, qids, subject, topic: chapter }, responses: qids.map((_, i) => (i < correct ? 0 : 1)), key: [0, 0, 0, 0], qTimeMs: [10000, 70000, 10000, 70000], marked: [], elapsedMs: 0, topics: [] } as unknown as Attempt;
};
const today = new Date();
const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

describe("tester", () => {
  it("keeps last and best score per chapter, timed tests only", () => {
    const r = chapterRecords([at("Polity", "Polity 1", 4, 1), at("Polity", "Polity 1", 2, 2), at("Polity", "Polity 2", 4, 3, "practice")]);
    expect(recordOf(r, "Polity", "Polity 1")).toMatchObject({ tests: 2, last: 0.5, best: 1 });
    expect(recordOf(r, "Polity", "Polity 2")).toBeUndefined();
  });

  it("plans the next untested chapter of each subject and ticks what was done today", () => {
    const plan = dailyPlan(items, [], key);
    expect(plan.rows.map((x) => x.chapter.chapter)).toEqual(expect.arrayContaining(["Polity 1", "Economy 1", "Geography 1"]));
    const after = dailyPlan(items, [at("Polity", "Polity 1", 3)], key);
    const p = after.rows.find((x) => x.chapter.chapter === "Polity 1")!;
    expect(p.done).toBe(true);
    expect(after.remaining).toBe(8);
    expect(after.total).toBe(9);
  });

  it("lists the weakest chapters first", () => {
    const w = weakChapters([at("Polity", "Polity 1", 4, 1), at("Economy", "Economy 1", 1, 2)]);
    expect(w[0].chapter).toBe("Economy 1");
  });

  it("sorts answers into fast/slow right/wrong", () => {
    expect(answerQuality(at("Polity", "Polity 1", 2))).toEqual({ fastRight: 1, slowRight: 1, fastWrong: 1, slowWrong: 1, skipped: 0 });
  });
});
