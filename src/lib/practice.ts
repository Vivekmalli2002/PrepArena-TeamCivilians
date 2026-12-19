import type { CbrtItem } from "./cbrt";

export interface ChapterInfo {
  unit: string;
  chapter: string;
  count: number;
  pyqs: number;
}

const unitNo = (u: string) => Number(/^Unit\s+(\d+)/i.exec(u)?.[1] ?? 999);

/** Subjects that have practice questions, in the order they are listed in the question books. */
export const practiceSubjects = (items: CbrtItem[]) => [...new Set(items.map((x) => x.subject))].sort();

/** The chapters of a subject in index order: unit by unit, then the chapter order inside the unit. */
export function practiceChapters(items: CbrtItem[], subject: string): ChapterInfo[] {
  const m = new Map<string, ChapterInfo & { no: number }>();
  for (const it of items) {
    if (it.subject !== subject) continue;
    const k = `${it.unit}\u0000${it.chapter}`;
    const c = m.get(k) ?? { unit: it.unit, chapter: it.chapter, count: 0, pyqs: 0, no: it.chapterNo };
    c.count++;
    if (it.pyq) c.pyqs++;
    c.no = Math.min(c.no, it.chapterNo);
    m.set(k, c);
  }
  return [...m.values()].sort((a, b) => unitNo(a.unit) - unitNo(b.unit) || a.no - b.no || a.chapter.localeCompare(b.chapter, "en", { numeric: true }));
}

/** Chapters grouped under their unit, for a drop-down with unit headings. */
export function chaptersByUnit(chapters: ChapterInfo[]): { unit: string; chapters: ChapterInfo[] }[] {
  const out: { unit: string; chapters: ChapterInfo[] }[] = [];
  for (const c of chapters) {
    const last = out[out.length - 1];
    if (last && last.unit === c.unit) last.chapters.push(c);
    else out.push({ unit: c.unit, chapters: [c] });
  }
  return out;
}

/** Questions of the chosen chapter (or of the whole subject when `chapter` is empty). */
export const practicePool = (items: CbrtItem[], subject: string, chapter: string) =>
  items.filter((x) => x.subject === subject && (!chapter || x.chapter === chapter));

/** Questions of several chapters of a subject (the whole subject when none is chosen). */
export const practicePoolMany = (items: CbrtItem[], subject: string, chapters: string[]) =>
  items.filter((x) => x.subject === subject && (!chapters.length || chapters.includes(x.chapter)));

/** Past days (before today, from the day tracking began) that are not marked complete. */
export function pendingDays(from: string, today: string, isDone: (d: string) => boolean): string[] {
  const out: string[] = [];
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const t = Date.UTC(ty, tm - 1, td);
  for (let d = Date.UTC(fy, fm - 1, fd); d < t; d += 86_400_000) {
    const k = new Date(d).toISOString().slice(0, 10);
    if (!isDone(k)) out.push(k);
  }
  return out;
}
