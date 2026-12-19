import { announced } from "./calendar";
import type { CbrtItem } from "./cbrt";
import { practiceChapters, type ChapterInfo } from "./practice";
import { scoreAttempt } from "./scoring";
import type { Attempt } from "./types";

export const TEST_SIZE = 30;
export const WEEKLY_SIZE = 50;
export const PLAN_SUBJECTS = ["Polity", "Economy", "Geography"] as const;
export const isWeekly = (a: Pick<Attempt, "config">) => a.config.key.includes(":weekly");

export interface Record_ {
  subject: string;
  /** Empty for a whole-subject test. */
  chapter: string;
  tests: number;
  last: number;
  best: number;
  lastAt: number;
}

const rk = (subject: string, chapter: string) => `${subject}\u0000${chapter}`;
const pct = (a: Attempt) => Math.max(0, scoreAttempt(a).percent);
const localDay = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Timed chapter and subject tests, one record per chapter: how many, last score, best score. Practice rounds do not count. */
export function chapterRecords(attempts: Attempt[]): Map<string, Record_> {
  const m = new Map<string, Record_>();
  for (const a of [...attempts].sort((x, y) => x.finishedAt - y.finishedAt)) {
    if (a.config.mode !== "exam" || !a.config.subject) continue;
    const chapter = a.config.topic ?? "";
    const k = rk(a.config.subject, chapter);
    const s = pct(a);
    const r = m.get(k);
    m.set(k, { subject: a.config.subject, chapter, tests: (r?.tests ?? 0) + 1, last: s, best: Math.max(r?.best ?? 0, s), lastAt: a.finishedAt });
  }
  return m;
}
export const recordOf = (m: Map<string, Record_>, subject: string, chapter: string) => m.get(rk(subject, chapter));

export interface PlanRow {
  subject: string;
  chapter: ChapterInfo;
  done: boolean;
  /** Score of the test taken today, when done. */
  score?: number;
}

export interface DailyPlan {
  rows: PlanRow[];
  /** Weekly mock, offered on Sundays. */
  weekly: { due: boolean; done: boolean } | null;
  examName: string | null;
  daysLeft: number | null;
  /** Chapters in the index not tested yet. */
  remaining: number;
  total: number;
  /** Chapter tests a day needed to finish the index before the exam. */
  perDay: number;
}

const DAY = 86_400_000;
const utc = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

/**
 * Today's tests: for each subject, the next chapter in the index that has not been tested yet; as many a day as it takes to finish the
 * index before the exam. Tests already taken today stay on the list, ticked. On Sundays a weekly mock from the tested chapters is added.
 */
export function dailyPlan(items: CbrtItem[], attempts: Attempt[], today: string): DailyPlan {
  const records = chapterRecords(attempts);
  const exam = announced().find((e) => e.date >= today);
  const daysLeft = exam ? Math.max(1, Math.round((utc(exam.date) - utc(today)) / DAY)) : null;
  const todays = attempts.filter((a) => a.config.mode === "exam" && a.config.subject && a.config.topic && localDay(a.finishedAt) === today);

  const rows: PlanRow[] = [];
  let remaining = 0;
  let total = 0;
  for (const subject of PLAN_SUBJECTS) {
    const chapters = practiceChapters(items, subject).filter((c) => c.count >= 5);
    total += chapters.length;
    const open = chapters.filter((c) => !recordOf(records, subject, c.chapter));
    remaining += open.length;
    const doneToday = todays.filter((a) => a.config.subject === subject);
    const quota = daysLeft ? Math.min(5, Math.max(1, Math.ceil((open.length + doneToday.length) / daysLeft))) : 1;
    for (const a of doneToday) {
      const c = chapters.find((x) => x.chapter === a.config.topic);
      if (c) rows.push({ subject, chapter: c, done: true, score: pct(a) });
    }
    const need = Math.max(0, quota - new Set(doneToday.map((a) => a.config.topic)).size);
    for (const c of open.filter((c) => !doneToday.some((a) => a.config.topic === c.chapter)).slice(0, need)) rows.push({ subject, chapter: c, done: false });
  }
  const sunday = new Date(utc(today)).getUTCDay() === 0;
  const weekly = sunday ? { due: true, done: attempts.some((a) => isWeekly(a) && localDay(a.finishedAt) === today) } : null;
  return { rows, weekly, examName: exam?.name ?? null, daysLeft, remaining, total, perDay: daysLeft ? Math.ceil(remaining / daysLeft) : 0 };
}

/** Items of the chapters already tested (or all items when there are too few), for the weekly mock. */
export function weeklyPool(items: CbrtItem[], attempts: Attempt[]): CbrtItem[] {
  const r = chapterRecords(attempts);
  const tested = items.filter((x) => PLAN_SUBJECTS.includes(x.subject as (typeof PLAN_SUBJECTS)[number]) && recordOf(r, x.subject, x.chapter));
  return tested.length >= WEEKLY_SIZE ? tested : items.filter((x) => PLAN_SUBJECTS.includes(x.subject as (typeof PLAN_SUBJECTS)[number]));
}

export interface SubjectStat {
  subject: string;
  tested: number;
  total: number;
  /** Average of the last score in each tested chapter, 0–1. */
  avg: number | null;
}

export function subjectStats(items: CbrtItem[], attempts: Attempt[]): SubjectStat[] {
  const r = chapterRecords(attempts);
  return PLAN_SUBJECTS.map((subject) => {
    const chapters = practiceChapters(items, subject).filter((c) => c.count >= 5);
    const got = chapters.map((c) => recordOf(r, subject, c.chapter)).filter((x): x is Record_ => !!x);
    return { subject, tested: got.length, total: chapters.length, avg: got.length ? got.reduce((n, x) => n + x.last, 0) / got.length : null };
  });
}

/** Tested chapters with the lowest last score, to retest first. */
export function weakChapters(attempts: Attempt[], n = 4): Record_[] {
  return [...chapterRecords(attempts).values()]
    .filter((x) => x.chapter)
    .sort((a, b) => a.last - b.last || a.lastAt - b.lastAt)
    .slice(0, n);
}

export interface QualityCounts {
  fastRight: number;
  slowRight: number;
  /** Wrong and quick: a guess or a careless slip. */
  fastWrong: number;
  /** Wrong after a long time: the concept is not clear, or an option trapped you. */
  slowWrong: number;
  skipped: number;
}

/** Sorts every answer of a test by right/wrong and fast/slow (fast = under 60% of the time allowed per question). */
export function answerQuality(a: Attempt): QualityCounts {
  const n = a.config.qids.length;
  const allowed = a.config.durationSec ? (a.config.durationSec * 1000) / n : 60_000;
  const q: QualityCounts = { fastRight: 0, slowRight: 0, fastWrong: 0, slowWrong: 0, skipped: 0 };
  a.config.qids.forEach((_, i) => {
    const r = a.responses[i];
    const fast = (a.qTimeMs[i] ?? 0) < allowed * 0.6;
    if (r == null) q.skipped++;
    else if (r === a.key[i]) q[fast ? "fastRight" : "slowRight"]++;
    else q[fast ? "fastWrong" : "slowWrong"]++;
  });
  return q;
}
