"use client";

import { Play, Timer } from "lucide-react";
import { useMemo, useState } from "react";
import { cbrtTest, type CbrtItem } from "@/lib/cbrt";
import { pct } from "@/lib/format";
import { chaptersByUnit, practiceChapters, practicePool, practiceSubjects } from "@/lib/practice";
import { chapterRecords, recordOf, TEST_SIZE } from "@/lib/tester";
import type { Attempt, QStat, TestConfig } from "@/lib/types";
import { Button, Card, Chip } from "./ui";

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
  const [chapter, setChapter] = useState("");
  const [count, setCount] = useState(TEST_SIZE);

  const subjects = useMemo(() => (items ? practiceSubjects(items) : []), [items]);
  const chapters = useMemo(() => (items && subject ? practiceChapters(items, subject) : []), [items, subject]);
  const groups = useMemo(() => chaptersByUnit(chapters), [chapters]);
  const pool = useMemo(() => (items && subject ? practicePool(items, subject, chapter) : []), [items, subject, chapter]);
  const records = useMemo(() => chapterRecords(attempts), [attempts]);
  const rec = subject ? recordOf(records, subject, chapter) : undefined;
  const n = Math.min(count, pool.length);

  const go = (mode: "practice" | "exam") => {
    if (!pool.length) return;
    const title = `${subject} · ${chapter || "All chapters"}`;
    start(cbrtTest({ pool, count: n, pyq: true, expected: true, order: mode === "exam" && !chapter ? "shuffle" : "book", mode, minutes: n, schemeId, day, title, subject, chapter }, qstats));
  };

  return (
    <Card className="p-4">
      <h2 className="font-display font-bold">Chapter and subject tests</h2>
      <p className="text-sm text-muted">Choose the subject and chapter. Leave the chapter on “All chapters” for a whole-subject test.</p>
      <div className="mt-4 grid gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-faint">Subject</span>
          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setChapter("");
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
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-faint">Chapter</span>
          <select value={chapter} onChange={(e) => setChapter(e.target.value)} aria-label="Chapter" disabled={!subject} className={select}>
            <option value="">{subject ? `All chapters · ${practicePool(items ?? [], subject, "").length} Q` : "Choose a subject first"}</option>
            {groups.map((g) => (
              <optgroup key={g.unit} label={g.unit}>
                {g.chapters.map((c) => {
                  const r = recordOf(records, subject, c.chapter);
                  return (
                    <option key={c.chapter} value={c.chapter}>
                      {r ? "✓ " : ""}
                      {c.chapter} · {c.count} Q{r ? ` · ${pct(r.last)}` : ""}
                    </option>
                  );
                })}
              </optgroup>
            ))}
          </select>
        </label>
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
    </Card>
  );
}
