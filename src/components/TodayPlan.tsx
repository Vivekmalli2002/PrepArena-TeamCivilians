"use client";

import { CalendarClock, Check, Play, Trophy } from "lucide-react";
import { useMemo } from "react";
import { cbrtTest, type CbrtItem } from "@/lib/cbrt";
import { pct } from "@/lib/format";
import { practicePool } from "@/lib/practice";
import { dailyPlan, TEST_SIZE, WEEKLY_SIZE, weeklyPool } from "@/lib/tester";
import type { Attempt, QStat, TestConfig } from "@/lib/types";
import { Button, Card } from "./ui";

/** Today's tests: the next chapters of the index, paced so the whole index is tested before the exam. */
export function TodayPlan({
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
  const plan = useMemo(() => (items ? dailyPlan(items, attempts, day) : null), [items, attempts, day]);
  if (!items || !plan) return <div className="skeleton h-44 rounded-3xl" />;

  const left = plan.rows.filter((r) => !r.done).length + (plan.weekly && !plan.weekly.done ? 1 : 0);
  const take = (subject: string, chapter: string) => {
    const pool = practicePool(items, subject, chapter);
    start(cbrtTest({ pool, count: Math.min(TEST_SIZE, pool.length), pyq: true, expected: true, order: "book", mode: "exam", minutes: Math.min(TEST_SIZE, pool.length), schemeId, day, title: `${subject} · ${chapter}`, subject, chapter }, qstats));
  };
  const weekly = () => {
    const pool = weeklyPool(items, attempts);
    start(cbrtTest({ pool, count: WEEKLY_SIZE, pyq: true, expected: true, order: "shuffle", mode: "exam", minutes: WEEKLY_SIZE, schemeId, day, title: "Weekly mock · Polity, Economy, Geography" }, qstats, `weekly${Date.now()}`));
  };

  return (
    <Card strong className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Today&apos;s tests</h2>
          <p className="text-sm text-muted">
            {left ? `${left} to take today` : "All done for today. Well done."}
            {plan.daysLeft != null && plan.examName ? ` · ${plan.examName} in ${plan.daysLeft} days` : ""}
          </p>
        </div>
        <div className="shrink-0 text-right text-xs text-muted">
          <div className="font-display text-xl font-bold text-fg tabular">
            {plan.total - plan.remaining}/{plan.total}
          </div>
          chapters tested
        </div>
      </div>
      {plan.daysLeft != null && plan.remaining > 0 && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
          <CalendarClock size={14} className="mt-0.5 shrink-0" />
          {plan.remaining} chapters still untested: about {plan.perDay} chapter tests a day finishes the index before the exam.
        </p>
      )}

      <ul className="mt-3 grid gap-2">
        {plan.rows.map((r) => (
          <li key={`${r.subject}:${r.chapter.chapter}`} className="flex min-w-0 items-center gap-3 rounded-2xl border border-hairline p-3">
            <div className={`grid size-9 shrink-0 place-items-center rounded-full ${r.done ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-primary-soft text-primary"}`}>{r.done ? <Check size={18} /> : <Play size={16} />}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{r.chapter.chapter}</div>
              <div className="truncate text-sm text-muted">
                {r.subject} · {r.chapter.unit.split(" · ")[0]} · {Math.min(TEST_SIZE, r.chapter.count)} Q
                {r.done && r.score != null ? ` · scored ${pct(r.score)}` : ""}
              </div>
            </div>
            <Button size="sm" variant={r.done ? "outline" : "primary"} onClick={() => take(r.subject, r.chapter.chapter)}>
              {r.done ? "Retake" : "Start"}
            </Button>
          </li>
        ))}
        {plan.weekly && (
          <li className="flex min-w-0 items-center gap-3 rounded-2xl border border-dashed border-primary/50 p-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">{plan.weekly.done ? <Check size={18} /> : <Trophy size={16} />}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">Sunday weekly mock</div>
              <div className="truncate text-sm text-muted">{WEEKLY_SIZE} mixed questions from the chapters you have tested</div>
            </div>
            <Button size="sm" variant={plan.weekly.done ? "outline" : "primary"} onClick={weekly}>
              {plan.weekly.done ? "Retake" : "Start"}
            </Button>
          </li>
        )}
        {!plan.rows.length && !plan.weekly && <li className="rounded-2xl border border-hairline p-3 text-sm text-muted">Every chapter in the index has been tested. Retest your weak chapters below.</li>}
      </ul>
    </Card>
  );
}
