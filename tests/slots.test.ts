import { describe, expect, it } from "vitest";
import type { CbrtItem } from "@/lib/cbrt";
import { BLOCK_SIZE, blockQuiz, DAY_TARGET, dayTotal, SLOTS, slotState } from "@/lib/slots";
import type { Attempt } from "@/lib/types";

const DAY = "2026-12-17";
const item = (id: number, subject: string, pyq = false): CbrtItem => ({ id, subject, unit: "Unit 1", chapter: "c", part: "p", no: id, pyq, stars: 1, chapterNo: 1 });
const items: CbrtItem[] = [
  ...Array.from({ length: 80 }, (_, i) => item(i + 1, "Polity")),
  ...Array.from({ length: 40 }, (_, i) => item(1000 + i, "Economy")),
  item(5000, "Polity", true),
];
const attempt = (key: string, qids: number[], responses: (number | null)[], answers: number[]): Attempt =>
  ({ id: key, finishedAt: Date.now(), config: { kind: "slot", key, title: "t", mode: "practice", schemeId: "appsc", durationSec: 0, qids }, responses, key: answers }) as unknown as Attempt;

describe("practice blocks", () => {
  it("is six blocks of 30, two per subject", () => {
    expect(SLOTS).toHaveLength(6);
    expect(DAY_TARGET).toBe(180);
    expect(SLOTS.map((s) => s.subject)).toEqual(["Polity", "Economy", "Geography", "Polity", "Economy", "Geography"]);
  });

  it("draws 30 expected questions of the block's subject, never PYQs", () => {
    const cfg = blockQuiz(items, [], {}, DAY, 1, "appsc")!;
    expect(cfg.qids).toHaveLength(BLOCK_SIZE);
    expect(cfg.key).toBe(`slot:${DAY}:1:1`);
    expect(cfg.qids).not.toContain(5000);
    expect(cfg.qids.every((id) => id < 1000)).toBe(true);
  });

  it("does not repeat a question used in another block today", () => {
    const first = blockQuiz(items, [], {}, DAY, 1, "appsc")!;
    const done = attempt(first.key, first.qids, first.qids.map(() => 0), first.qids.map(() => 0));
    const second = blockQuiz(items, [done], {}, DAY, 4, "appsc")!;
    expect(second.qids.filter((id) => first.qids.includes(id))).toEqual([]);
    expect(second.qids).toHaveLength(BLOCK_SIZE);
  });

  it("returns null when a subject has no questions", () => {
    expect(blockQuiz(items, [], {}, DAY, 3, "appsc")).toBeNull();
  });

  it("counts the day's questions and tracks block scores", () => {
    const a = attempt(`slot:${DAY}:2:1`, [1, 2, 3], [0, 1, null], [0, 0, 0]);
    expect(dayTotal([a, attempt(`slot:2026-11-01:2:1`, [9], [0], [0])], DAY)).toBe(3);
    expect(slotState([a], DAY, 2).last?.asked).toBe(3);
  });
});
