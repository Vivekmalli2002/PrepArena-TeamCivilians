"use client";

import { Check, Play, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import type { LoadedBank } from "@/lib/bank";
import { parseCbrt, type CbrtItem } from "@/lib/cbrt";
import { BLOCK_SIZE, blockQuiz, DAY_TARGET, dayTotal, SLOTS, slotState } from "@/lib/slots";
import type { Attempt, QStat, TestConfig } from "@/lib/types";
import { Button, ButtonLink, Card } from "./ui";

/**
 * Six practice blocks a day, 30 expected questions each from the bank: Polity, Economy and Geography, two blocks apiece.
 * One tap starts a block; nothing to choose.
 */
export function StudySlots({
  bank,
  attempts,
  qstats,
  day,
  schemeId,
  start,
}: {
  bank: LoadedBank | null;
  attempts: Attempt[];
  qstats: Record<number, QStat>;
  day: string;
  schemeId: string;
  start: (c: TestConfig | null) => void;
}) {
  const [items, setItems] = useState<CbrtItem[] | null>(null);
  const [failed, setFailed] = useState(false);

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

  const total = dayTotal(attempts, day);
  const ready = !!bank && !!items;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-bold">Today&apos;s practice blocks</h3>
          <p className="text-sm text-muted">Six blocks of {BLOCK_SIZE} expected questions from the bank: Polity, Economy and Geography, two blocks each.</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-xl font-bold">{total}</div>
          <div className="text-xs text-muted">of {DAY_TARGET} today</div>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-hairline">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, (total / DAY_TARGET) * 100)}%` }} />
      </div>
      {failed && <p className="mt-3 text-sm text-bad">Could not load the questions. Check your connection and try again.</p>}

      <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
        {SLOTS.map((s) => {
          const st = slotState(attempts, day, s.id);
          const done = st.attempts.length > 0;
          const last = st.attempts[st.attempts.length - 1];
          const cfg = ready ? blockQuiz(items, attempts, qstats, day, s.id, schemeId, bank.isActive) : null;
          return (
            <li key={s.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-hairline p-3">
              <div className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${done ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-primary-soft text-primary"}`}>
                {done ? <Check size={18} /> : s.id}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{s.subject}</div>
                <div className="truncate text-sm text-muted">
                  {st.last ? `${s.label} · ${st.last.correct}/${st.last.asked} correct` : `${s.label} · ${BLOCK_SIZE} expected questions`}
                </div>
              </div>
              {last && (
                <ButtonLink size="sm" variant="soft" href={`/results?id=${last.id}`}>
                  Review
                </ButtonLink>
              )}
              <Button size="sm" variant={done ? "outline" : "primary"} disabled={!cfg} onClick={() => start(cfg)}>
                {done ? (
                  <>
                    <Plus size={14} /> {BLOCK_SIZE} more
                  </>
                ) : (
                  <>
                    <Play size={14} /> Start {BLOCK_SIZE}
                  </>
                )}
              </Button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
