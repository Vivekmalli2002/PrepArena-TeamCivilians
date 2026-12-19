"use client";

import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { dateDone, fmtDay, keyOf, MONTHS, weekdayOf, WEEKDAYS } from "@/lib/calendar";
import { pendingDays } from "@/lib/practice";
import { dayKey } from "@/lib/random";
import { useApp } from "@/lib/store";
import { Button, Card, cx } from "./ui";

/** Step 3. Mark each study day complete; days that passed without being marked show as pending. */
export function StudyCalendar() {
  const today = dayKey();
  const profile = useApp((s) => s.profile);
  const marked = useApp((s) => s.calDone);
  const sched = useApp((s) => s.sched);
  const toggle = useApp((s) => s.toggleCalDay);
  const [y0, m0] = today.split("-").map(Number);
  const [view, setView] = useState({ year: y0, month0: m0 - 1 });

  // Tracking starts the day the profile was made, or the first day the learner marked, whichever is earlier.
  const from = useMemo(() => {
    const start = profile ? dayKey(new Date(profile.createdAt)) : today;
    const first = Object.keys(marked).sort()[0];
    return first && first < start ? first : start;
  }, [profile, today, marked]);

  const isDone = (d: string) => dateDone(d, sched, marked);
  const pending = useMemo(() => pendingDays(from, today, (d) => dateDone(d, sched, marked)), [from, today, sched, marked]);
  const doneCount = Object.keys(marked).length;
  const todayDone = isDone(today);

  const { year, month0 } = view;
  const first = weekdayOf(keyOf(year, month0, 1));
  const n = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const go = (d: number) => setView(({ year: y, month0: m }) => (m + d < 0 ? { year: y - 1, month0: 11 } : m + d > 11 ? { year: y + 1, month0: 0 } : { year: y, month0: m + d }));

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-2xl bg-primary text-sm font-bold text-white">3</div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display font-bold">Study calendar</h2>
          <p className="text-sm text-muted">Mark a day complete when you have finished it. Missed days stay pending.</p>
        </div>
        <div className="shrink-0 text-right text-sm tabular">
          <div className="font-bold text-good">{doneCount} done</div>
          <div className={cx("font-bold", pending.length ? "text-bad" : "text-muted")}>{pending.length} pending</div>
        </div>
      </div>

      <Button className="mt-4 w-full" variant={todayDone ? "outline" : "primary"} onClick={() => toggle(today)}>
        <Check size={17} /> {todayDone ? "Today is complete (tap to undo)" : "Mark today complete"}
      </Button>

      <div className="mt-4 flex items-center justify-between">
        <button onClick={() => go(-1)} aria-label="Previous month" className="grid size-9 place-items-center rounded-full hover:bg-hairline">
          <ChevronLeft size={18} />
        </button>
        <div className="font-display font-bold">
          {MONTHS[month0]} {year}
        </div>
        <button onClick={() => go(1)} aria-label="Next month" className="grid size-9 place-items-center rounded-full hover:bg-hairline">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-faint">
        {WEEKDAYS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const key = keyOf(year, month0, d);
          const done = isDone(key);
          const future = key > today;
          const late = !done && !future && key < today && key >= from;
          return (
            <button
              key={i}
              disabled={future}
              onClick={() => toggle(key)}
              aria-label={`${fmtDay(key)}${done ? ", complete" : late ? ", pending" : ""}`}
              className={cx(
                "aspect-square rounded-xl border text-sm font-semibold tabular transition",
                done ? "border-good/40 bg-good-soft text-good" : late ? "border-bad/40 bg-bad-soft text-bad" : "border-hairline",
                key === today && "ring-2 ring-primary ring-offset-1 ring-offset-transparent",
                future && "opacity-40",
              )}
            >
              {done ? "✓" : d}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-good" /> Complete
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-bad" /> Pending
        </span>
      </div>

      {pending.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-faint">Pending days · tap to mark complete</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {pending.slice(-14).reverse().map((d) => (
              <button key={d} onClick={() => toggle(d)} className="h-8 rounded-full border border-bad/40 bg-bad-soft px-3 text-sm font-medium text-bad">
                {fmtDay(d)}
              </button>
            ))}
            {pending.length > 14 && <span className="self-center text-xs text-muted">+{pending.length - 14} earlier</span>}
          </div>
        </div>
      )}
    </Card>
  );
}
