import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chaptersBank, indexBank } from "@/lib/bank";

const raw = JSON.parse(readFileSync("public/data/index.json", "utf8"));
const bank = indexBank(raw);
const ch = chaptersBank(bank);

describe("topics are grouped into a short list of book-style chapters", () => {
  it("shows far fewer entries to pick from than there are topics", () => {
    expect(bank.topics.length).toBeGreaterThan(600);
    expect(ch.topics.length).toBeLessThan(360);
    // the general-studies subjects, where the clutter was, shrink the most
    const gs = (list: { subject: string }[]) => list.filter((t) => ["polity", "history", "geography", "economy", "scitech", "society", "current", "mental", "env", "numericals"].includes(t.subject)).length;
    expect(gs(bank.topics)).toBeGreaterThan(450);
    expect(gs(ch.topics)).toBeLessThan(110);
  });
  it("keeps every question and never repeats a chapter name", () => {
    expect(ch.topics.reduce((n, t) => n + t.count, 0)).toBe(bank.topics.reduce((n, t) => n + t.count, 0));
    const names = ch.topics.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    const ids = ch.topics.flatMap((t) => t.qids);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("gives each general-studies subject about 3–12 chapters, with the former topics as sub-topics", () => {
    for (const s of ["polity", "history", "geography", "economy", "scitech", "society", "current", "mental", "env"]) {
      const own = ch.topics.filter((t) => t.subject === s);
      expect(own.length, s).toBeGreaterThanOrEqual(3);
      expect(own.length, s).toBeLessThanOrEqual(14);
      for (const t of own) if (bank.topics.filter((x) => x.subject === s && x.chapter === t.name).length > 1) expect(t.subtopics.reduce((n, x) => n + x.qids.length, 0)).toBe(t.count);
    }
    const polity = ch.topics.filter((t) => t.subject === "polity").map((t) => t.name);
    expect(polity[0]).toBe("Constitution: making, features & rights");
    expect(ch.topics.find((t) => t.name === "Ancient India")!.subtopics.some((s) => s.name === "Mauryan Empire & Ashoka")).toBe(true);
    expect(ch.topics.find((t) => t.name === "Physics")!.subtopics.length).toBeGreaterThan(5);
  });
  it("groups the numericals by their source subject and leaves chapter-based subjects alone", () => {
    const num = ch.topics.filter((t) => t.subject === "numericals");
    expect(num.length).toBeLessThanOrEqual(20);
    expect(num.every((t) => t.name.startsWith("Numericals: "))).toBe(true);
    const civil = ch.topics.filter((t) => t.subject === "civil-geo").map((t) => t.name).sort();
    expect(civil).toEqual(bank.topics.filter((t) => t.subject === "civil-geo").map((t) => t.name).sort());
  });
  it("sorts chapters in rule order inside a subject", () => {
    const hist = ch.topics.filter((t) => t.subject === "history").map((t) => t.name);
    expect(hist.indexOf("Ancient India")).toBeLessThan(hist.indexOf("Medieval India"));
    expect(hist.indexOf("Medieval India")).toBeLessThan(hist.indexOf("Modern India: British rule, reforms & revolts"));
    expect(hist.indexOf("Modern India: freedom struggle (1885–1947)")).toBeLessThan(hist.indexOf("AP history: ancient Andhra"));
  });
});
