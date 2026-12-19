"use client";

import { Check, ChevronDown, Play, Timer } from "lucide-react";
import { useMemo, useState } from "react";
import { cbrtTest, type CbrtItem } from "@/lib/cbrt";
import { pct } from "@/lib/format";
import { chaptersByUnit, practiceChapters, practicePoolMany, practiceSubjects } from "@/lib/practice";
import { chapterRecords, recordOf, TEST_SIZE } from "@/lib/tester";
import type { Attempt, QStat, TestConfig } from "@/lib/types";
import { Button, Card, Chip, Sheet } from "./ui";

const SIZES = [10, 20, 30, 50];
const select = "h-12 w-full rounded-2xl border border-hairline bg-glass px-3 text-base outline-none focus:border-primary disabled:opacity-50";

/**
 * Chapter and subject tests. Pick a subject and a chapter (in the order of the book index), then take it as a timed test or practise it
 * with explanations. The score of every timed test is kept per chapter. Wrong answers land in the error log by themselves.
 */
export function PracticePicker({
  items,
  attempts,
  qstats,
  day,
  schemeId,
  start,
}: {
  items: CbrtItem[] | null;
  attempts: Attempt[];
  qstats: Record<number, QStat>;
  day: string;
  schemeId: string;
  start: (c: TestConfig | null) => void;
}) {
  const [subject, setSubject] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [count, setCount] = useState(TEST_SIZE);

  const subjects = useMemo(() => (items ? practiceSubjects(items) : []), [items]);
  const chapters = useMemo(() => (items && subject ? practiceChapters(items, subject) : []), [items, subject]);
  const groups = useMemo(() => chaptersByUnit(chapters), [chapters]);
  const pool = useMemo(() => (items && subject ? practicePoolMany(items, subject, chosen) : []), [items, subject, chosen]);
  const records = useMemo(() => chapterRecords(attempts), [attempts]);
  const rec = subject && chosen.length <= 1 ? recordOf(records, subject, chosen[0] ?? "") : undefined;
  const toggle = (c: string) => setChosen((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]));
  const n = Math.min(count, pool.length);

  const go = (mode: "practice" | "exam") => {
    if (!pool.length) return;
    const many = chosen.length > 1;
    const title = `${subject} · ${chosen.length === 0 ? "All chapters" : many ? `${chosen.length} chapters` : chosen[0]}`;
    // The score is kept per chapter for a single-chapter or whole-subject test; a mixed test is not tied to one chapter.
    start(cbrtTest({ pool, count: n, pyq: true, expected: true, order: mode === "exam" && chosen.length !== 1 ? "shuffle" : "book", mode, minutes: n, schemeId, day, title, ...(many ? {} : { subject, chapter: chosen[0] ?? "" }) }, qstats));
  };

  return (
    <Card className="p-4">
      <h2 className="font-display font-bold">Chapter and subject tests</h2>
      <p className="text-sm text-muted">Choose a subject, then one chapter, several chapters, or leave it on all chapters for a whole-subject test.</p>
      <div className="mt-4 grid gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-faint">Subject</span>
          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setChosen([]);
            }}
            aria-label="Subject"
            disabled={!items}
            className={select}
          >
            <option value="">{items ? "Select subject" : "Loading…"}</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-faint">Chapters</span>
          <button type="button" disabled={!subject} onClick={() => setPicking(true)} aria-label="Chapters" className={`${select} flex items-center justify-between text-left`}>
            <span className="truncate">
              {!subject ? "Choose a subject first" : chosen.length === 0 ? `All chapters · ${pool.length} Q` : chosen.length === 1 ? chosen[0] : `${chosen.length} chapters · ${pool.length} Q`}
            </span>
            <ChevronDown size={18} className="shrink-0 text-muted" />
          </button>
        </div>
        <div>
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-faint">Questions</span>
          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <Chip key={s} on={count === s} onClick={() => setCount(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </div>
      </div>
      {rec && (
        <p className="mt-3 rounded-2xl bg-primary-soft px-3 py-2 text-sm font-semibold text-primary">
          {rec.tests} {rec.tests === 1 ? "test" : "tests"} taken · last {pct(rec.last)} · best {pct(rec.best)}
        </p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button disabled={!pool.length} onClick={() => go("exam")}>
          <Timer size={16} /> Take test
        </Button>
        <Button variant="outline" disabled={!pool.length} onClick={() => go("practice")}>
          <Play size={16} /> Practice
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted">
        {pool.length ? `${n} questions, unseen ones first. The test is timed at 1 minute a question; practice shows the explanation after each answer.` : "Pick a subject to begin."}
      </p>
      <Sheet open={picking} onClose={() => setPicking(false)} title={`${subject} · choose chapters`}>
        <div className="mb-3 flex gap-2">
          <Button size="sm" variant="soft" onClick={() => setChosen(chapters.map((c) => c.chapter))}>
            Select all
          </Button>
          <Button size="sm" variant="outline" onClick={() => setChosen([])}>
            Clear (all chapters)
          </Button>
        </div>
        <div className="grid gap-3">
          {groups.map((g) => {
            const names = g.chapters.map((c) => c.chapter);
            const all = names.every((c) => chosen.includes(c));
            return (
              <div key={g.unit}>
                <button type="button" onClick={() => setChosen((x) => (all ? x.filter((c) => !names.includes(c)) : [...new Set([...x, ...names])]))} className="flex w-full items-center justify-between text-left text-xs font-bold uppercase tracking-wide text-primary">
                  {g.unit}
                  <span className="normal-case text-muted">{all ? "Unselect unit" : "Select unit"}</span>
                </button>
                <ul className="mt-1 grid gap-1">
                  {g.chapters.map((c) => {
                    const on = chosen.includes(c.chapter);
                    const r = recordOf(records, subject, c.chapter);
                    return (
                      <li key={c.chapter}>
                        <button type="button" onClick={() => toggle(c.chapter)} aria-pressed={on} className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left ${on ? "border-primary bg-primary-soft" : "border-hairline"}`}>
                          <span className={`grid size-5 shrink-0 place-items-center rounded-md border ${on ? "border-primary bg-primary text-on-primary" : "border-hairline"}`}>{on && <Check size={14} />}</span>
                          <span className="min-w-0 flex-1 text-sm">{c.chapter}</span>
                          <span className="shrink-0 text-xs text-muted tabular">
                            {c.count} Q{r ? ` · ${pct(r.last)}` : ""}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        <Button className="mt-4 w-full" onClick={() => setPicking(false)}>
          Done · {chosen.length === 0 ? "all chapters" : `${chosen.length} selected`} · {pool.length} Q
        </Button>
      </Sheet>
    </Card>
  );
}
