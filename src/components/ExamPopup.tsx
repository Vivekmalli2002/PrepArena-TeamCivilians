"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import { countdowns, fmtDay } from "@/lib/calendar";
import { dayKey } from "@/lib/random";
import { useApp, useHydrated } from "@/lib/store";
import { Button, Sheet } from "./ui";

const SEEN = "tc-exam-popup";

/**
 * When the app is opened, a pop-up shows the days left for the next two exams (announced dates first, then the tentative months).
 * It shows once per opening of the app (a session), not on every screen.
 */
export function ExamPopup() {
  const hydrated = useHydrated();
  const onboarded = useApp((s) => !!s.profile);
  const [closed, setClosed] = useState(() => {
    try {
      return sessionStorage.getItem(SEEN) === "1";
    } catch {
      return false;
    }
  });
  if (!hydrated || !onboarded) return null;
  const next = countdowns(dayKey())
    .filter((c) => c.status !== "held")
    .slice(0, 2);
  const close = () => {
    setClosed(true);
    try {
      sessionStorage.setItem(SEEN, "1");
    } catch {}
  };
  return (
    <Sheet open={!closed && next.length > 0} onClose={close} title="Days left for your exams">
      <div className="grid gap-3">
        {next.map((c, i) => {
          const tentative = c.kind === "month";
          return (
            <div key={c.id} className="rounded-3xl border border-hairline bg-glass p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                <Flag size={14} /> {i === 0 ? "First exam" : "Second exam"} · {c.title}
                {tentative && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-800 dark:text-amber-200">Tentative</span>}
              </div>
              <div className="mt-1 font-display text-4xl font-bold tabular">
                {c.status === "today" ? "Today" : c.status === "window" ? "This month" : <>{tentative && <span className="mr-1 text-2xl font-semibold text-muted">~</span>}{c.daysToStart}<span className="ml-1.5 text-base font-semibold text-muted">days to go</span></>}
              </div>
              <div className="mt-1 text-sm">{tentative ? <>Expected in <b>{c.monthLabel}</b> · date not announced yet</> : fmtDay(c.start)}</div>
              {tentative && c.exams.length > 1 && <div className="mt-1 text-xs text-muted">{c.exams.map((e) => e.name).join(" · ")}</div>}
            </div>
          );
        })}
      </div>
      <Button className="mt-4 w-full" onClick={close}>
        Start preparing
      </Button>
    </Sheet>
  );
}
