"use client";

import { Activity, RotateCcw } from "lucide-react";
import { useMemo } from "react";
import type { CbrtItem } from "@/lib/cbrt";
import { MISTAKE_REASONS } from "@/lib/extras";
import { pct } from "@/lib/format";
import { collectMistakes, isMastered, mistakeStats } from "@/lib/mistakes";
import { scoreAttempt } from "@/lib/scoring";
import { subjectStats, weakChapters } from "@/lib/tester";
import { useApp } from "@/lib/store";
import type { Attempt } from "@/lib/types";
import { ButtonLink, Card, cx } from "./ui";

const tone = (v: number) => (v >= 0.6 ? "var(--good)" : v >= 0.35 ? "var(--warn)" : "var(--bad)");

/** Where you stand: tested chapters and score per subject, the weakest chapters to retest, why answers go wrong, and your speed. */
export function AnalysisCard({ items, attempts }: { items: CbrtItem[] | null; attempts: Attempt[] }) {
  const tags = useApp((s) => s.mistakeTags);
  const done = useApp((s) => s.mistakeDone ?? {});
  const stats = useMemo(() => (items ? subjectStats(items, attempts) : []), [items, attempts]);
  const weak = useMemo(() => weakChapters(attempts), [attempts]);
  const timed = useMemo(() => attempts.filter((a) => a.config.mode === "exam" && a.config.subject), [attempts]);
  const speed = useMemo(() => {
    if (!timed.length) return null;
    let ms = 0;
    let q = 0;
    let acc = 0;
    for (const a of timed) {
      ms += a.qTimeMs.reduce((x, y) => x + y, 0);
      q += a.config.qids.length;
      acc += scoreAttempt(a).percent;
    }
    return { sec: ms / q / 1000, avg: acc / timed.length, tests: timed.length };
  }, [timed]);
  const reasons = useMemo(() => {
    const open = collectMistakes(attempts).filter((m) => !isMastered(m, done));
    return mistakeStats(open, (m) => tags[m.id] ?? m.auto).byReason;
  }, [attempts, done, tags]);
  const reasonTotal = Object.values(reasons).reduce((x, y) => x + y, 0);

  return (
    <Card className="p-4">
      <h2 className="flex items-center gap-1.5 font-display font-bold">
        <Activity size={16} className="text-primary" /> Analysis
      </h2>
      {!speed ? (
        <p className="mt-1 text-sm text-muted">Take your first chapter test and your analysis appears here: score by subject, weak chapters, speed and why answers go wrong.</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Tile label="Tests taken" value={String(speed.tests)} />
            <Tile label="Average score" value={pct(Math.max(0, speed.avg))} />
            <Tile label="Time a question" value={`${Math.round(speed.sec)} s`} warn={speed.sec > 60} />
          </div>
          <p className="mt-1 text-xs text-muted">Exam pace is about 60 seconds a question.</p>
        </>
      )}

      <div className="mt-4 space-y-3">
        {stats.map((s) => (
          <div key={s.subject}>
            <div className="flex justify-between text-sm">
              <span className="font-semibold">{s.subject}</span>
              <span className="tabular text-muted">
                {s.tested}/{s.total} chapters{s.avg != null ? ` · ${pct(s.avg)}` : ""}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-hairline">
              <div className="h-full rounded-full" style={{ width: `${s.total ? (s.tested / s.total) * 100 : 0}%`, background: s.avg != null ? tone(s.avg) : "var(--primary)" }} />
            </div>
          </div>
        ))}
      </div>

      {weak.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-faint">Weakest chapters · retest these</p>
          <ul className="mt-2 grid gap-1.5">
            {weak.map((w) => (
              <li key={`${w.subject}:${w.chapter}`} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {w.chapter} <span className="text-muted">· {w.subject}</span>
                </span>
                <b className="tabular" style={{ color: tone(w.last) }}>
                  {pct(w.last)}
                </b>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Pick the chapter in the test box above to retake it.</p>
        </div>
      )}

      {reasonTotal > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-faint">Why open errors happened</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {MISTAKE_REASONS.filter((r) => reasons[r.id]).map((r) => (
              <span key={r.id} className={cx("rounded-full border border-hairline px-3 py-1 text-sm")} title={r.hint}>
                {r.label} <b className="tabular">{reasons[r.id]}</b>
              </span>
            ))}
          </div>
        </div>
      )}
      <ButtonLink href="/progress" variant="soft" size="sm" className="mt-4">
        <RotateCcw size={14} /> Full progress report
      </ButtonLink>
    </Card>
  );
}

function Tile({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-2xl border border-hairline p-2">
      <div className={cx("font-display text-xl font-bold tabular", warn && "text-bad")}>{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}
