import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Q = { id: string; topic: string; subtopic: string; question: string; options: string[]; answerIndex: number; explanation: string; source: string; qb: { unit: string; chapterNo: number; no: number; pyq: boolean; stars: number; part: string } };
// [questions, previous-year questions] per unit, from the book's contents table (817 questions, 188 PYQs)
const EXPECT: Record<number, [number, number]> = { 1: [57, 6], 2: [84, 19], 3: [72, 15], 4: [46, 6], 5: [80, 18], 6: [90, 39], 7: [98, 16], 8: [101, 24], 9: [59, 13], 10: [66, 29], 11: [47, 3], 12: [17, 0] };
const units: Record<number, Q[]> = Object.fromEntries(Object.keys(EXPECT).map((u) => [u, JSON.parse(readFileSync(`data/questions/qb-geography-unit${u}.json`, "utf8")) as Q[]]));

describe("Geography question bank, Units 1–12 (YUDDAM 2027 Complete Practice Book)", () => {
  it("has every question of the book: the cover table's counts per unit, and 817 / 188 PYQs in all", () => {
    for (const [u, [n, pyq]] of Object.entries(EXPECT)) {
      expect(units[+u].length, `unit ${u}`).toBe(n);
      expect(units[+u].filter((q) => q.qb.pyq).length, `unit ${u} PYQs`).toBe(pyq);
    }
    expect(Object.values(units).flat()).toHaveLength(817);
  });
  it("gives every question four distinct options, a key and a real explanation, with no heading leaked into the text", () => {
    for (const qs of Object.values(units))
      for (const q of qs) {
        expect(q.options, q.id).toHaveLength(4);
        expect(new Set(q.options).size, q.id).toBe(4);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(4);
        expect(q.explanation.length, q.id).toBeGreaterThan(20);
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
        expect(q.source, q.id).toMatch(/^YUDDAM 2027 Geography QB · Unit \d+/);
      }
  });
  it("keeps the book's own order of parts inside a unit (parts and the one-liner drills never go backwards)", () => {
    for (const [u, qs] of Object.entries(units)) {
      const no = qs.map((q) => q.qb.chapterNo);
      expect(no, `unit ${u}`).toEqual([...no].sort((a, b) => a - b));
    }
  });
  it("rebuilds a 'Match the following' table as List-I / List-II and keeps the answer text printed with the key", () => {
    const q = units[1].find((x) => x.question.startsWith("Match the following: List-I a. Chandrasekhar limit"))!;
    expect(q.question).toContain("List-II i. Cloud of gas and dust in which stars are born ii. Maximum mass");
    expect(q.options[q.answerIndex]).toBe("a-ii, b-iii, c-iv, d-i");
    const hot = units[1].find((x) => x.question.startsWith("Match the following planets"))!;
    expect(hot.options[hot.answerIndex]).toBe("a-ii, b-i, c-iv, d-iii");
  });
  it("marks previous-year questions with their paper, and files the places-in-the-news annex as Unit 12", () => {
    const pyq = units[1].find((q) => q.qb.pyq)!;
    expect(pyq.source).toContain("PYQ APPSC G1 2017");
    expect(units[12].every((q) => !q.qb.pyq && /^12\.[12] /.test(q.topic))).toBe(true);
    expect(units[6].find((q) => q.topic.startsWith("6.10 "))!.topic).toContain("Single-fact drill");
  });
});
