/**
 * CBRT practice: a separate daily practice from the question-bank units (YUDDAM 2027 / Last Minute IAS unit PDFs), in the TCS iON console
 * style, with a set size the student adjusts (the daily target is 150–200 questions). The questions and their explanations are in the
 * normal bank; `public/data/cbrt.json` says which of them belong to which subject, unit, chapter and part.
 */
import { preferFresh } from "./tests";
import { shuffle } from "./random";
import type { QStat, TestConfig, Mode } from "./types";

export const CBRT_DAILY = { min: 150, max: 200 };

export interface CbrtItem {
  id: number;
  subject: string;
  unit: string;
  chapter: string;
  part: string;
  /** Question number inside the unit PDF (book order). */
  no: number;
  pyq: boolean;
  /** 1–3 for expected questions: how likely the book rates them. */
  stars: number;
  /** Chapter number in the practice-order index (Polity: data/polity-index.json), so chapters run in the order of the index. */
  chapterNo: number;
}

export function parseCbrt(raw: { fields: string[]; items: (string | number)[][] }): CbrtItem[] {
  const f = raw.fields;
  const at = (k: string) => f.indexOf(k);
  return raw.items.map((r) => ({
    id: r[at("id")] as number,
    subject: r[at("subject")] as string,
    unit: r[at("unit")] as string,
    chapter: r[at("chapter")] as string,
    part: r[at("part")] as string,
    no: r[at("no")] as number,
    pyq: r[at("pyq")] === 1,
    stars: r[at("stars")] as number,
    chapterNo: r[at("chapterNo")] as number,
  }));
}

export interface UnitInfo {
  subject: string;
  unit: string;
  count: number;
  pyqs: number;
  chapters: { name: string; count: number }[];
}

/** Subjects → units → chapters that have questions, in book order. */
export function unitsOf(items: CbrtItem[]): UnitInfo[] {
  const out = new Map<string, UnitInfo>();
  for (const it of [...items].sort((a, b) => a.subject.localeCompare(b.subject) || a.unit.localeCompare(b.unit, "en", { numeric: true }) || a.chapterNo - b.chapterNo || a.no - b.no)) {
    const k = `${it.subject}\u0000${it.unit}`;
    const u = out.get(k) ?? { subject: it.subject, unit: it.unit, count: 0, pyqs: 0, chapters: [] };
    u.count++;
    if (it.pyq) u.pyqs++;
    const c = u.chapters.find((x) => x.name === it.chapter);
    if (c) c.count++;
    else u.chapters.push({ name: it.chapter, count: 1 });
    out.set(k, u);
  }
  return [...out.values()];
}

export interface CbrtOptions {
  /** Questions to draw from (already narrowed to the chosen units and chapters). */
  pool: CbrtItem[];
  count: number;
  pyq: boolean;
  expected: boolean;
  order: "book" | "shuffle";
  mode: Mode;
  minutes: number;
  schemeId: string;
  day: string;
  title: string;
  /** Set for a chapter or subject test, so its score is kept per chapter. */
  subject?: string;
  chapter?: string;
}

/** The questions a set of choices leaves available. */
export const available = (pool: CbrtItem[], pyq: boolean, expected: boolean) => pool.filter((x) => (x.pyq ? pyq : expected));

export const cbrtKeyPrefix = (day: string) => `cbrt:${day}:`;

export function cbrtTest(o: CbrtOptions, qstats: Record<number, QStat>, nonce: number | string = Date.now()): TestConfig | null {
  const pool = available(o.pool, o.pyq, o.expected);
  if (!pool.length) return null;
  const n = Math.max(1, Math.min(o.count, pool.length));
  const byId = new Map(pool.map((x) => [x.id, x]));
  // unseen questions first (so a daily practice does not repeat what was already done), then the ones answered longest ago
  const picked = preferFresh(pool.map((x) => x.id), qstats).slice(0, n);
  const qids = o.order === "book" ? [...picked].sort((a, b) => byId.get(a)!.chapterNo - byId.get(b)!.chapterNo || byId.get(a)!.no - byId.get(b)!.no) : shuffle(picked);
  return {
    kind: "cbrt",
    key: `${cbrtKeyPrefix(o.day)}${nonce}`,
    title: o.title,
    subtitle: `${qids.length} Q · ${o.mode === "exam" ? (o.minutes ? `${o.minutes} min` : "untimed") : "practice, explanations as you go"}`,
    mode: o.mode,
    schemeId: o.schemeId,
    durationSec: o.mode === "exam" ? o.minutes * 60 : 0,
    qids,
    ...(o.subject ? { subject: o.subject, topic: o.chapter ?? "" } : {}),
  };
}

/** Questions practised today in CBRT sets, for the daily-target bar. */
export function doneToday(attempts: { config: { key: string; qids: number[] } }[], day: string): number {
  return attempts.filter((a) => a.config.key.startsWith(cbrtKeyPrefix(day))).reduce((n, a) => n + a.config.qids.length, 0);
}
