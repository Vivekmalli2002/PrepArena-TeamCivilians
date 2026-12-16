import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const repeats = JSON.parse(readFileSync("data/repeats.json", "utf8")) as Record<string, number>;
const index = JSON.parse(readFileSync("public/data/index.json", "utf8")) as { topics: { subject: string; qids: number[]; all: number[] }[] };
const live = new Set(index.topics.flatMap((t) => t.qids));
const everything = new Set(index.topics.flatMap((t) => t.all));
const cbrt = JSON.parse(readFileSync("public/data/cbrt.json", "utf8")) as { items: unknown[][] };

describe("questions that repeat the same fact are hidden, the best one stays", () => {
  it("hides each repeat but keeps it in its topic file, and keeps the question it points to", () => {
    for (const [id, keeper] of Object.entries(repeats)) {
      expect(live.has(Number(id)), `repeat ${id} is hidden`).toBe(false);
      expect(everything.has(Number(id)), `repeat ${id} stays in its file`).toBe(true);
      expect(live.has(keeper), `keeper ${keeper} of ${id} is live`).toBe(true);
      expect(String(keeper) in repeats, `no chains: ${keeper}`).toBe(false);
    }
  });
  it("never hides a question-bank unit question", () => {
    expect(cbrt.items).toHaveLength(828 + 817 + 706); // Polity Units 6–10 + the Geography and Economy books
    for (const it of cbrt.items) expect(String(it[0]) in repeats).toBe(false);
  });
});
