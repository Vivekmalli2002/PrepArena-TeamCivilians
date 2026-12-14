import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Q = { id: string; topic: string; question: string; options: string[]; answerIndex: number; explanation: string; qb: { unit: string; chapterNo: number; no: number; pyq: boolean; part: string } };
const index = JSON.parse(readFileSync("data/polity-index.json", "utf8")) as { chapters: { no: number; name: string; lk: string; unit: number }[] };
const units: Record<number, Q[]> = Object.fromEntries([6, 7, 8, 9, 10].map((u) => [u, JSON.parse(readFileSync(`data/questions/qb-polity-unit${u}.json`, "utf8")) as Q[]]));
const topicNo = (t: string) => Number(/^Ch ([\d.]+) ·/.exec(t)?.[1] ?? NaN);

describe("Polity question bank, Units 6–10 (YUDDAM 2027)", () => {
  it("has every question of every unit PDF, four options, a key and an explanation", () => {
    expect(Object.values(units).map((q) => q.length)).toEqual([75, 82, 90, 244, 337]);
    for (const qs of Object.values(units))
      for (const q of qs) {
        expect(q.options, q.id).toHaveLength(4);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(4);
        expect(q.explanation.length, q.id).toBeGreaterThan(20);
        expect(q.explanation, q.id).not.toMatch(/^(Chapters? [\d,\s–-]+ ·|Part \d+ ·|Extra Expected Set)/m); // no heading leaked into an explanation
      }
  });
  it("numbers the questions 1..n inside each unit, in the PDF's order", () => {
    for (const qs of Object.values(units)) expect(qs.map((q) => q.qb.no)).toEqual(qs.map((_, i) => i + 1));
  });
  it("files each question under a chapter of the Polity 360 index (or the unit's 'other questions' bucket)", () => {
    for (const qs of Object.values(units)) {
      for (const q of qs) {
        if (q.topic.startsWith("Unit 10 intro")) continue; // Unit 10's concept questions sit just before Ch 92 (chapterNo 91.5)
        const no = topicNo(q.topic);
        expect(q.qb.chapterNo, q.id).toBe(no);
        if (Number.isInteger(no)) {
          const c = index.chapters.find((x) => x.no === no)!;
          expect(q.topic, q.id).toBe(`Ch ${no} · ${c.name.replace(/\s+/g, " ")} (LK ${c.lk})`);
        } else expect(q.topic).toMatch(/— other questions$/);
      }
    }
  });
  it("places questions where the book puts them (Parts that name one chapter, and keyword placement inside a multi-chapter Part)", () => {
    const byTopic = (u: number, text: RegExp) => units[u].filter((q) => text.test(q.question)).map((q) => topicNo(q.topic));
    expect(byTopic(6, /^Which Article of the Indian Constitution is described as the heart and soul/)).toEqual([8]);
    expect(byTopic(7, /^Consider the following statements about High Courts/)).toEqual([37]);
    expect(byTopic(7, /^Consider the following statements about Lok Adalats/)).toEqual([41]);
    expect(byTopic(8, /^Consider the following statements about the GST Council/)).toEqual([50]);
    expect(byTopic(8, /National Green Tribunal/)).toEqual([39]); // a tribunal asked in Unit 8 sits in the index chapter "Tribunals"
  });
  it("marks the previous-year questions (29 + 24 + 42 + 37 + 32)", () => {
    expect(Object.values(units).map((qs) => qs.filter((q) => q.qb.pyq).length)).toEqual([29, 24, 42, 37, 32]);
  });
});
