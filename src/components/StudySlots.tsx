"use client";

import { BookX, Check, ChevronRight, Play, Plus, RotateCcw, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { LoadedBank } from "@/lib/bank";
import { parseCbrt, type CbrtItem } from "@/lib/cbrt";
import { collectMistakes, isMastered } from "@/lib/mistakes";
import { useApp } from "@/lib/store";
import { BLOCK_SIZE, blockQuiz, DAY_TARGET, dayTotal, missedToday, revisionAttempts, revisionQuiz, SECONDS_PER_Q, SLOTS, slotState } from "@/lib/slots";
import type { Attempt, QStat, TestConfig } from "@/lib/types";
import { Button, ButtonLink, Card } from "./ui";

/**
 * The daily loop in three steps:
 *  1. Practice: six timed blocks of 30 APPSC-style expected questions (Polity, Economy, Geography), then look at the traps in the results.
 *  2. Revise: every question missed in step 1 comes back with its explanation until it is answered right.
 *  3. Error log: what is still wrong is kept in the log, with reasons and notes.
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
  const mastered = useApp((s) => s.mistakeDone ?? {});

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
  const isActive = bank?.isActive;
  const missed = missedToday(attempts, day, isActive).length;
  const revCfg = revisionQuiz(attempts, day, schemeId, isActive);
  const revRounds = revisionAttempts(attempts, day).length;
  const log = useMemo(() => collectMistakes(attempts).filter((m) => !isMastered(m, mastered)), [attempts, mastered]);
  const repeated = log.filter((m) => m.times >= 2).length;

  return (
    <div className="grid gap-3">
      {/* Step 1 */}
      <Card className="p-4">
        <StepHead n={1} icon={<Zap size={16} />} title="Practice fast" text={`${BLOCK_SIZE} APPSC-style questions a block, ${SECONDS_PER_Q} s each. Read the options for traps, then look at them in the results.`} right={`${total}/${DAY_TARGET}`} />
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
                  <div className="truncate text-sm text-muted">{st.last ? `${st.last.correct}/${st.last.asked} correct` : `${BLOCK_SIZE} questions · ${(BLOCK_SIZE * SECONDS_PER_Q) / 60} min`}</div>
                </div>
                {last && (
                  <ButtonLink size="sm" variant="soft" href={`/results?id=${last.id}`}>
                    Traps
                  </ButtonLink>
                )}
                <Button size="sm" variant={done ? "outline" : "primary"} disabled={!cfg} onClick={() => start(cfg)}>
                  {done ? (
                    <>
                      <Plus size={14} /> {BLOCK_SIZE} more
                    </>
                  ) : (
                    <>
                      <Play size={14} /> Start
                    </>
                  )}
                </Button>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Step 2 */}
      <Card className="p-4">
        <StepHead n={2} icon={<RotateCcw size={16} />} title="Revise your errors" text="Every question you missed comes back with its explanation, until you get it right." right={missed ? `${missed} left` : total ? "clear" : ""} />
        <Button className="mt-3 w-full" disabled={!revCfg} onClick={() => start(revCfg)}>
          <RotateCcw size={16} />
          {revCfg ? `Revise ${revCfg.qids.length} errors` : total ? (revRounds ? "All errors revised" : "No errors today") : "Finish a block first"}
        </Button>
      </Card>

      {/* Step 3 */}
      <Link href="/mistakes">
        <Card className="p-4 transition hover:-translate-y-0.5">
          <StepHead n={3} icon={<BookX size={16} />} title="Error log" text={log.length ? `${log.length} open errors${repeated ? `, ${repeated} missed more than once` : ""}. Add the reason and a note for each.` : "Nothing open. Whatever you get wrong is saved here with the reason."} right="" chevron />
        </Card>
      </Link>
    </div>
  );
}

function StepHead({ n, icon, title, text, right, chevron }: { n: number; icon: React.ReactNode; title: string; text: string; right: string; chevron?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid size-9 shrink-0 place-items-center rounded-2xl bg-primary text-sm font-bold text-white">{n}</div>
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-1.5 font-display font-bold text-primary">
          {icon}
          <span className="text-fg">{title}</span>
        </h3>
        <p className="text-sm text-muted">{text}</p>
      </div>
      {right && <div className="shrink-0 font-display text-lg font-bold tabular">{right}</div>}
      {chevron && <ChevronRight size={18} className="mt-2 shrink-0 text-muted" />}
    </div>
  );
}
