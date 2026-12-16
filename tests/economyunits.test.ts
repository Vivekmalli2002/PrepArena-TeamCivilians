import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Q = { id: string; topic: string; subtopic: string; question: string; options: string[]; answerIndex: number; explanation: string; source: string; qb: { unit: string; chapterNo: number; no: number; pyq: boolean; stars: number; part: string } };
// [questions, previous-year questions] per unit, from the book's cover table (706 questions, 191 PYQs)
const EXPECT: Record<number, [number, number]> = { 1: [79, 26], 2: [70, 19], 3: [68, 17], 4: [58, 16], 5: [80, 29], 6: [58, 16], 7: [50, 13], 8: [51, 10], 9: [53, 12], 10: [55, 14], 11: [63, 19], 12: [21, 0] };
const units: Record<number, Q[]> = Object.fromEntries(Object.keys(EXPECT).map((u) => [u, JSON.parse(readFileSync(`data/questions/qb-economy-unit${u}.json`, "utf8")) as Q[]]));

describe("Economy question bank, Units 1–12 (YUDDAM 2027 Complete Practice Book)", () => {
  it("has every question of the book: the cover table's counts per unit, and 706 / 191 PYQs in all", () => {
    for (const [u, [n, pyq]] of Object.entries(EXPECT)) {
      expect(units[+u].length, `unit ${u}`).toBe(n);
      expect(units[+u].filter((q) => q.qb.pyq).length, `unit ${u} PYQs`).toBe(pyq);
    }
    expect(Object.values(units).flat()).toHaveLength(706);
  });
  it("gives every question four distinct options, a key and a real explanation, with no heading leaked into the text", () => {
    for (const qs of Object.values(units))
      for (const q of qs) {
        expect(q.options, q.id).toHaveLength(4);
        expect(new Set(q.options).size, q.id).toBe(4);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(4);
        expect(q.explanation.length, q.id).toBeGreaterThan(10); // the one-liner drills carry one-line explanations
        expect(q.explanation, q.id).not.toMatch(/^(Unit \d+[A-C]? ·|Annex ·|Part \d+ ·|Correct answer:)/m);
        expect(q.question, q.id).not.toMatch(/^(Part \d+ ·|[AB] · (Previous|Expected))/);
      }
  });
  it("numbers the questions 1..n inside each unit, in the book's order", () => {
    for (const qs of Object.values(units)) expect(qs.map((q) => q.qb.no)).toEqual(qs.map((_, i) => i + 1));
  });
  it("files each question under its part of the unit (topic 'unit.part Name'), the unit being the chapter group", () => {
    for (const [u, qs] of Object.entries(units))
      for (const q of qs) {
        expect(q.topic, q.id).toMatch(new RegExp(`^${u}\\.\\d+ `));
        expect(q.qb.unit, q.id).toMatch(new RegExp(`^Unit ${u} · `));
        expect(q.qb.chapterNo, q.id).toBe(Number(q.topic.split(" ")[0].split(".")[1]));
        expect(q.source, q.id).toMatch(/^YUDDAM 2027 Economy QB · Unit \d+/);
      }
  });
  it("keeps the book's own order of parts inside a unit (parts and the one-liner drills never go backwards)", () => {
    for (const [u, qs] of Object.entries(units)) {
      const no = qs.map((q) => q.qb.chapterNo);
      expect(no, `unit ${u}`).toEqual([...no].sort((a, b) => a - b));
    }
  });
  it("rebuilds a 'Match the following' table as List-I / List-II and keeps the answer text printed with the key", () => {
    const q = units[1].find((x) => x.question.startsWith("Match the following: List-I a. Trade"))!;
    expect(q.question).toContain("List-II i. Central Statistical Organisation ii. Service Sector");
    expect(q.options[q.answerIndex]).toBe("a-ii, b-iii, c-iv, d-i");
    const aid = units[10].find((x) => x.question.startsWith("Match the following externally aided projects"))!;
    expect(aid.question).toContain("c. AP Integrated Irrigation and Agriculture Transformation Project d. Green Energy Corridor List-II");
    expect(aid.options[aid.answerIndex]).toBe("a-iii, b-iv, c-i, d-ii");
    const who = units[12].find((x) => x.question.startsWith("Match the following persons"))!;
    expect(who.options[who.answerIndex]).toBe("a-iv, b-i, c-ii, d-iii");
  });
  it("marks previous-year questions with their paper, and files the current-economy annex as Unit 12", () => {
    const pyq = units[1].find((q) => q.qb.pyq)!;
    expect(pyq.source).toContain("PYQ APPSC G1 2018");
    expect(units[1].some((q) => q.source.includes("PYQ APPSC G2 Mains 2025"))).toBe(true);
    expect(units[12].every((q) => !q.qb.pyq && /^12\.[12] /.test(q.topic))).toBe(true);
    expect(units[12][0].qb.unit).toBe("Unit 12 · Current Economy 2026 (Annex)");
    expect(units[1].find((q) => q.topic.startsWith("1.3 "))!.topic).toContain("Single-fact drill");
  });
});
