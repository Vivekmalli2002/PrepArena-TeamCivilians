"use client";

import { Play, Timer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { examById } from "@/content/catalog";
import { available, CBRT_DAILY, cbrtTest, doneToday, parseCbrt, unitsOf, type CbrtItem } from "@/lib/cbrt";
import { dayKey } from "@/lib/random";
import { useApp, useHydrated } from "@/lib/store";
import { useStartTest } from "@/components/useStartTest";
import { Button, Card, Chip, PageSkeleton, Segmented, SectionTitle, cx } from "@/components/ui";
import type { Mode } from "@/lib/types";

const PRESETS = [150, 175, 200];

export function CbrtScreen() {
  const hydrated = useHydrated();
  const attempts = useApp((s) => s.attempts);
  const qstats = useApp((s) => s.qstats);
  const examId = useApp((s) => s.profile?.examId);
  const schemeId = examById(examId)?.schemeId ?? "appsc";
  const { start, dialog } = useStartTest();
  const [items, setItems] = useState<CbrtItem[] | null>(null);
  const [error, setError] = useState("");
  const [subject, setSubject] = useState<string | null>(null);
  const [units, setUnits] = useState<string[] | null>(null);
  const [chapters, setChapters] = useState<string[] | null>(null);
  const [pyq, setPyq] = useState(true);
  const [expected, setExpected] = useState(true);
  const [count, setCount] = useState(CBRT_DAILY.min);
  const [order, setOrder] = useState<"book" | "shuffle">("shuffle");
  const [mode, setMode] = useState<Mode>("exam");
  const [minutes, setMinutes] = useState<number | null>(null);
  const today = dayKey();

  useEffect(() => {
    let live = true;
    fetch("/data/cbrt.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => live && setItems(parseCbrt(j)))
      .catch(() => live && setError("Could not load the question-bank units. Check your connection and try again."));
    return () => {
      live = false;
    };
  }, []);

  const allUnits = useMemo(() => (items ? unitsOf(items) : []), [items]);
  const subjects = useMemo(() => [...new Set(allUnits.map((u) => u.subject))], [allUnits]);
  const sub = subject ?? subjects[0] ?? "";
  const ownUnits = allUnits.filter((u) => u.subject === sub);
  const unitSel = units ?? ownUnits.map((u) => u.unit);
  const chosenUnits = ownUnits.filter((u) => unitSel.includes(u.unit));
  // a chapter of the practice index can be asked in more than one unit (Centre–State relations in Units 8 and 9): list it once, with all its questions
  const ownChapters = [...chosenUnits.flatMap((u) => u.chapters).reduce((m, c) => m.set(c.name, { name: c.name, count: (m.get(c.name)?.count ?? 0) + c.count }), new Map<string, { name: string; count: number }>()).values()];
  const chapSel = chapters ?? ownChapters.map((c) => c.name);

  const pool = (items ?? []).filter((x) => x.subject === sub && unitSel.includes(x.unit) && chapSel.includes(x.chapter));
  const avail = available(pool, pyq, expected);
  const max = avail.length;
  const n = Math.max(0, Math.min(count, max));
  const mins = minutes ?? n;
  const done = doneToday(attempts, today);

  if (error) return <p className="text-bad">{error}</p>;
  if (!hydrated || !items) return <PageSkeleton />;

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const title = chosenUnits.length === 1 ? `CBRT Practice · ${sub} · ${chosenUnits[0].unit}` : `CBRT Practice · ${sub}`;

  return (
    <div>
      {dialog}
      <h1 className="font-display text-[28px] font-extrabold sm:text-4xl">CBRT practice</h1>
      <p className="mt-1 text-sm text-muted">
        Daily practice in the TCS iON exam style, from the question-bank units. Pick the subject, unit and chapters, set how many questions you want and start. Every question
        has an explanation.
      </p>

      <Card className="mt-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-bold">Today&apos;s CBRT practice</h2>
            <p className="text-sm text-muted">Daily target: {CBRT_DAILY.min}–{CBRT_DAILY.max} questions.</p>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-display text-xl font-bold tabular">{done}</div>
            <div className="text-xs text-muted">of {CBRT_DAILY.min}–{CBRT_DAILY.max}</div>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-hairline">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, (done / CBRT_DAILY.min) * 100)}%` }} />
        </div>
      </Card>

      <SectionTitle>1 · Subject and unit</SectionTitle>
      <Card className="space-y-4 p-4">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-faint">Subject</span>
          <select
            value={sub}
            onChange={(e) => {
              setSubject(e.target.value);
              setUnits(null);
              setChapters(null);
            }}
            aria-label="Subject"
            className="h-12 w-full rounded-2xl border border-hairline bg-glass px-3 text-base outline-none focus:border-primary"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-faint">Unit</span>
          <div className="flex flex-wrap gap-2">
            {ownUnits.map((u) => (
              <Chip
                key={u.unit}
                on={unitSel.includes(u.unit)}
                onClick={() => {
                  setUnits(toggle(unitSel, u.unit));
                  setChapters(null);
                }}
              >
                {u.unit} <span className="ml-1 opacity-70 tabular">{u.count}</span>
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-faint">Chapters</span>
            <button className="text-xs font-semibold text-primary" onClick={() => setChapters(chapSel.length === ownChapters.length ? [] : null)}>
              {chapSel.length === ownChapters.length ? "Clear" : "Select all"}
            </button>
          </div>
          <div className="grid gap-1.5">
            {ownChapters.map((c) => {
              const on = chapSel.includes(c.name);
              return (
                <label key={c.name} className={cx("flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 text-sm transition", on ? "border-primary bg-primary-soft" : "border-hairline")}>
                  <input type="checkbox" checked={on} onChange={() => setChapters(toggle(chapSel, c.name))} className="size-4 accent-[var(--primary)]" />
                  <span className="min-w-0 flex-1 font-medium">{c.name}</span>
                  <span className="shrink-0 text-xs text-muted tabular">{c.count} Q</span>
                </label>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip on={pyq} onClick={() => setPyq(!pyq)}>
            Previous-year questions
          </Chip>
          <Chip on={expected} onClick={() => setExpected(!expected)}>
            Expected questions
          </Chip>
        </div>
      </Card>

      <SectionTitle>2 · How many questions</SectionTitle>
      <Card className="space-y-3 p-4">
        <div className="flex items-end justify-between gap-3">
          <div className="font-display text-4xl font-bold tabular">{n}</div>
          <div className="text-right text-sm text-muted tabular">of {max} available</div>
        </div>
        <input
          type="range"
          min={Math.min(10, Math.max(1, max))}
          max={Math.max(1, max)}
          step={1}
          value={n}
          onChange={(e) => setCount(Number(e.target.value))}
          aria-label="Number of questions"
          disabled={max === 0}
          className="w-full accent-[var(--primary)]"
        />
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <Chip key={p} on={n === Math.min(p, max)} onClick={() => setCount(p)}>
              {p}
            </Chip>
          ))}
          <Chip on={max > 0 && n === max} onClick={() => setCount(max)}>
            All {max}
          </Chip>
          <label className="ml-auto flex items-center gap-2 text-sm text-muted">
            Exact
            <input
              type="number"
              min={1}
              max={Math.max(1, max)}
              value={n}
              onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
              aria-label="Exact number of questions"
              className="h-10 w-20 rounded-xl border border-hairline bg-glass px-2 text-center tabular outline-none focus:border-primary"
            />
          </label>
        </div>
        <p className="text-xs text-muted">Questions you have not seen come first, so a daily practice does not repeat what you already did.</p>
      </Card>

      <SectionTitle>3 · Mode</SectionTitle>
      <Card className="space-y-3 p-4">
        <Segmented<Mode>
          label="Mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "exam", label: "Exam · timed" },
            { value: "practice", label: "Practice" },
          ]}
        />
        {mode === "exam" && (
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted">Time allowed (minutes)</span>
            <input
              type="number"
              min={1}
              max={400}
              value={mins}
              onChange={(e) => setMinutes(Math.max(1, Number(e.target.value) || 1))}
              aria-label="Minutes"
              className="h-10 w-24 rounded-xl border border-hairline bg-glass px-2 text-center tabular outline-none focus:border-primary"
            />
          </label>
        )}
        <Segmented<"book" | "shuffle">
          label="Order"
          value={order}
          onChange={setOrder}
          options={[
            { value: "shuffle", label: "Shuffled" },
            { value: "book", label: "Index order" },
          ]}
        />
        <p className="text-xs text-muted">
          {mode === "exam"
            ? "Opens in the TCS iON-style console: question palette, Save & Next, Mark for Review. Explanations are in the review after you submit."
            : "Untimed. The answer and explanation show right after each question."}
        </p>
      </Card>

      <Button
        className="mt-5 w-full"
        size="lg"
        disabled={n === 0}
        onClick={() =>
          start(
            cbrtTest({ pool, count: n, pyq, expected, order, mode, minutes: mins, schemeId, day: today, title }, qstats),
          )
        }
      >
        {mode === "exam" ? <Timer size={18} /> : <Play size={18} />} Start {n} question{n === 1 ? "" : "s"}
      </Button>
    </div>
  );
}
