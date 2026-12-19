"use client";

import { Check } from "lucide-react";
import { useMemo } from "react";
import { EXAM_DATES } from "@/content/exam-dates";
import { daysBetween, dateDone, fmtDay } from "@/lib/calendar";
import { pendingDays } from "@/lib/practice";
import { dayKey } from "@/lib/random";
import { useApp } from "@/lib/store";
import { Button, Card, cx } from "./ui";

/** The two Prelims that count: Group-1 on 24 Jan 2027 and Group-2 on 21 Feb 2027. */
const PRELIMS = EXAM_DATES.filter((e) => (e.id === "group1-prelims" || e.id === "group2-prelims") && e.date);

/** Study days that passed without being marked complete, counted towards the two Prelims, and a button to mark today. */
export function PendingDays() {
  const today = dayKey();
  const profile = useApp((s) => s.profile);
  const marked = useApp((s) => s.calDone);
  const sched = useApp((s) => s.sched);
  const toggle = useApp((s) => s.toggleCalDay);

  // Counting starts the day the profile was made, or the first day marked complete, whichever is earlier.
  const from = useMemo(() => {
    const start = profile ? dayKey(new Date(profile.createdAt)) : today;
    const first = Object.keys(marked).sort()[0];
    return first && first < start ? first : start;
  }, [profile, today, marked]);
  const pending = useMemo(() => pendingDays(from, today, (d) => dateDone(d, sched, marked)), [from, today, sched, marked]);
  const doneCount = useMemo(() => {
    let n = 0;
    for (let d = from; d < today; d = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + 1)).toISOString().slice(0, 10)) if (dateDone(d, sched, marked)) n++;
    return n;
  }, [from, today, sched, marked]);
  const todayDone = dateDone(today, sched, marked);

  return (
    <Card className="mt-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold">Study days to the Prelims</h2>
          <p className="text-sm text-muted">Mark each day complete in the calendar below. A day that passes unmarked is pending.</p>
        </div>
        <div className="shrink-0 text-right text-sm tabular">
          <div className="font-bold text-good">{doneCount} done</div>
          <div className={cx("font-bold", pending.length ? "text-bad" : "text-muted")}>{pending.length} pending</div>
        </div>
      </div>

      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {PRELIMS.map((e) => {
          const left = daysBetween(today, e.date!);
          return (
            <li key={e.id} className="rounded-2xl border border-hairline p-3">
              <div className="font-semibold">{e.name}</div>
              <div className="text-sm text-muted">{fmtDay(e.date!)}</div>
              <div className="mt-1 text-sm tabular">{left > 0 ? <><b>{left}</b> days left</> : left === 0 ? <b>Exam day</b> : "Held"}</div>
            </li>
          );
        })}
      </ul>

      <Button className="mt-3 w-full" variant={todayDone ? "outline" : "primary"} onClick={() => toggle(today)}>
        <Check size={17} /> {todayDone ? "Today is complete (tap to undo)" : "Mark today complete"}
      </Button>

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
