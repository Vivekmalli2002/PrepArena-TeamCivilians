"use client";

import { motion } from "framer-motion";
import { Play } from "lucide-react";
import { examById } from "@/content/catalog";
import { fmtClock } from "@/lib/format";
import { dayKey } from "@/lib/random";
import { useApp, useHydrated, useSession } from "@/lib/store";
import { AnalysisCard } from "@/components/AnalysisCard";
import { ErrorCards } from "@/components/ErrorCards";
import { Onboarding } from "@/components/Onboarding";
import { PracticePicker } from "@/components/PracticePicker";
import { StudyCalendar } from "@/components/StudyCalendar";
import { TodayPlan } from "@/components/TodayPlan";
import { useCbrtItems } from "@/lib/useCbrt";
import { useStartTest } from "@/components/useStartTest";
import { ButtonLink, Card, PageSkeleton, enter } from "@/components/ui";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function HomeScreen() {
  const hydrated = useHydrated();
  const profile = useApp((s) => s.profile);
  if (!hydrated) return <PageSkeleton />;
  if (!profile) return <Onboarding />;
  return <Dashboard />;
}

/** Home is the tester: today's tests, chapter and subject tests, analysis, error log with flash cards, study calendar. */
function Dashboard() {
  const profile = useApp((s) => s.profile)!;
  const qstats = useApp((s) => s.qstats);
  const attempts = useApp((s) => s.attempts);
  const { items } = useCbrtItems();
  const session = useSession((s) => s.session);
  const { start, dialog } = useStartTest();
  const schemeId = examById(profile.examId)?.schemeId ?? "appsc";
  const today = dayKey();

  const inProgress = session?.started ? session : null;
  const answered = inProgress?.responses.filter((r) => r != null).length ?? 0;

  return (
    <motion.div variants={enter.container} initial="hidden" animate="show" className="grid gap-3">
      {dialog}
      <motion.div variants={enter.item}>
        <p className="text-sm font-medium text-muted">{greeting()}</p>
        <h1 className="font-display text-[28px] font-extrabold leading-tight sm:text-4xl">{profile.name ? profile.name : "Aspirant"}</h1>
      </motion.div>

      {inProgress && (
        <motion.div variants={enter.item}>
          <Card strong className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">Continue where you left off</p>
              <h2 className="truncate font-display font-bold">{inProgress.config.title}</h2>
              <p className="text-sm text-muted">
                {answered}/{inProgress.config.qids.length} answered · {fmtClock(inProgress.elapsedMs)} spent
              </p>
            </div>
            <ButtonLink href="/play">
              <Play size={16} /> Resume
            </ButtonLink>
          </Card>
        </motion.div>
      )}

      <motion.div variants={enter.item}>
        <TodayPlan items={items} attempts={attempts} qstats={qstats} day={today} schemeId={schemeId} start={start} />
      </motion.div>
      <motion.div variants={enter.item}>
        <PracticePicker items={items} attempts={attempts} qstats={qstats} day={today} schemeId={schemeId} start={start} />
      </motion.div>
      <motion.div variants={enter.item}>
        <AnalysisCard items={items} attempts={attempts} />
      </motion.div>
      <motion.div variants={enter.item}>
        <ErrorCards />
      </motion.div>
      <motion.div variants={enter.item}>
        <StudyCalendar />
      </motion.div>
    </motion.div>
  );
}
