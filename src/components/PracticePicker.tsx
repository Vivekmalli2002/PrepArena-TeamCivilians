"use client";

import { Play, Timer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cbrtTest, parseCbrt, type CbrtItem } from "@/lib/cbrt";
import { chaptersByUnit, practiceChapters, practicePool, practiceSubjects } from "@/lib/practice";
import type { QStat, TestConfig } from "@/lib/types";
import { Button, Card, Chip } from "./ui";

const SIZES = [10, 20, 30, 50];
const select = "h-12 w-full rounded-2xl border border-hairline bg-glass px-3 text-base outline-none focus:border-primary disabled:opacity-50";

/**
 * Step 1. Pick a subject and a chapter (in the order of the book index), then practise it with explanations as you go,
 * or take it as a timed test. Every wrong answer lands in the error log (step 2) by itself.
 */
export function PracticePicker({ qstats, day, schemeId, start }: { qstats: Record<number, QStat>; day: string; schemeId: string; start: (c: TestConfig | null) => void }) {
  const [items, setItems] = useState<CbrtItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [count, setCount] = useState(20);

  useEffect(() => {
    let live = true;
    fetch("/data/cbrt.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => live && setItems(parseCbrt(j)))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  const subjects = useMemo(() => (items ? practiceSubjects(items) : []), [items]);
  const groups = useMemo(() => (items && subject ? chaptersByUnit(practiceChapters(items, subject)) : []), [items, subject]);
  const pool = useMemo(() => (items && subject ? practicePool(items, subject, chapter) : []), [items, subject, chapter]);
  const n = Math.min(count, pool.length);

  const go = (mode: "practice" | "exam") => {
    if (!pool.length) return;
    const title = `${subject} · ${chapter || "All chapters"}`;
    start(cbrtTest({ pool, count: n, pyq: true, expected: true, order: "book", mode, minutes: n, schemeId, day, title }, qstats));
  };

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-2xl bg-primary text-sm font-bold text-white">1</div>
        <div>
          <h2 className="font-display font-bold">Practice block</h2>
          <p className="text-sm text-muted">Choose the subject and chapter, then practise or take a test. Wrong answers go to your error log.</p>
        </div>
      </div>
      {failed && <p className="mt-3 text-sm text-bad">Could not load the questions. Check your connection and try again.</p>}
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
                {g.chapters.map((c) => (
                  <option key={c.chapter} value={c.chapter}>
                    {c.chapter} · {c.count} Q
                  </option>
                ))}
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
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button disabled={!pool.length} onClick={() => go("practice")}>
          <Play size={16} /> Practice
        </Button>
        <Button variant="outline" disabled={!pool.length} onClick={() => go("exam")}>
          <Timer size={16} /> Test
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted">
        {pool.length ? `${n} questions in book order, unseen ones first. Practice shows the explanation after each answer; Test is timed at 1 minute a question.` : "Pick a subject to begin."}
      </p>
    </Card>
  );
}
