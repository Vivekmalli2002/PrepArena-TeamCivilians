"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  ChevronRight,
  Flame,
  GraduationCap,
  Layers,
  Play,
  Target,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { examById } from "@/content/catalog";
import { useExamBank } from "@/lib/useExamBank";
import { fmtClock, pct } from "@/lib/format";
import { dayKey } from "@/lib/random";
import { currentStreak, useApp, useHydrated, useSession } from "@/lib/store";
import { ExamPicker } from "@/components/ExamPicker";
import { ToolsCards } from "@/components/ToolsCards";
import { Onboarding } from "@/components/Onboarding";
import { StudySlots } from "@/components/StudySlots";
import { ProgressRing } from "@/components/ProgressRing";
import { useStartTest } from "@/components/useStartTest";
import { ButtonLink, Card, PageSkeleton, SectionTitle, Sheet, enter } from "@/components/ui";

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

function Dashboard() {
  const { bank } = useExamBank();
  const profile = useApp((s) => s.profile)!;
  const attempts = useApp((s) => s.attempts);
  const qstats = useApp((s) => s.qstats);
  const activeDays = useApp((s) => s.activeDays);
  const session = useSession((s) => s.session);
  const { start, dialog } = useStartTest();
  const [examOpen, setExamOpen] = useState(false);

  const exam = examById(profile.examId);
  const schemeId = exam?.schemeId ?? "appsc";
  const today = dayKey();
  const streak = currentStreak(activeDays);

  const stats = useMemo(() => {
    const seen = Object.keys(qstats).length;
    let n = 0;
    let c = 0;
    for (const s of Object.values(qstats)) {
      n += s.n;
      c += s.c;
    }
    return { seen, accuracy: n ? c / n : 0, tests: attempts.length };
  }, [qstats, attempts.length]);


  const inProgress = session?.started ? session : null;
  const answered = inProgress?.responses.filter((r) => r != null).length ?? 0;

  return (
    <motion.div variants={enter.container} initial="hidden" animate="show">
      {dialog}
      <motion.div variants={enter.item} className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted">{greeting()}</p>
          <h1 className="font-display text-[28px] font-extrabold leading-tight sm:text-4xl">
            {profile.name ? profile.name : "Aspirant"}
          </h1>
        </div>
        <button
          onClick={() => setExamOpen(true)}
          className="glass flex h-10 items-center gap-2 rounded-full pl-3 pr-2 text-sm font-semibold"
          aria-label={`Target exam: ${exam?.name}. Change`}
        >
          <GraduationCap size={17} className="text-primary" />
          {exam?.short}
          <ChevronRight size={16} className="text-muted" />
        </button>
      </motion.div>

      {/* Continue */}
      {inProgress && (
      <motion.div variants={enter.item} className="mt-3">
        {inProgress ? (
          <Card strong className="relative overflow-hidden p-5">
            <div className="absolute -right-10 -top-10 size-40 rounded-full bg-primary/15 blur-2xl" />
            <p className="text-xs font-bold uppercase tracking-wider text-primary">Continue where you left off</p>
            <h2 className="mt-1 font-display text-xl font-bold">{inProgress.config.title}</h2>
            <p className="mt-1 text-sm text-muted">
              {answered}/{inProgress.config.qids.length} answered · {fmtClock(inProgress.elapsedMs)} spent ·{" "}
              {inProgress.config.mode === "exam" ? "Exam mode" : "Practice mode"}
            </p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-hairline">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: pct(answered / inProgress.config.qids.length) }}
              />
            </div>
            <ButtonLink href="/play" className="mt-4 w-full sm:w-auto">
              <Play size={18} /> Resume test
            </ButtonLink>
          </Card>
        ) : null}
      </motion.div>
      )}

      {/* The daily loop: practice fast, revise errors, error log */}
      <motion.div variants={enter.item} className="mt-5">
        <StudySlots bank={bank} attempts={attempts} qstats={qstats} day={today} schemeId={schemeId} start={start} />
      </motion.div>

      {/* Quick stats */}
      <SectionTitle
        action={
          <Link href="/progress" className="flex items-center gap-1 text-sm font-semibold text-primary">
            Details <ArrowRight size={15} />
          </Link>
        }
      >
        Your progress
      </SectionTitle>
      <motion.div variants={enter.item} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={<Flame size={18} />} tone="text-orange-500" label="Day streak" value={String(streak)} />
        <Stat icon={<Trophy size={18} />} tone="text-primary" label="Tests taken" value={String(stats.tests)} />
        <Stat
          icon={<Target size={18} />}
          tone="text-good"
          label="Accuracy"
          value={stats.tests ? pct(stats.accuracy) : "—"}
        />
        <Card className="flex items-center gap-3 p-4">
          <ProgressRing value={bank ? stats.seen / bank.total : 0} size={44} stroke={5}>
            <Layers size={15} className="text-primary" />
          </ProgressRing>
          <div>
            <div className="font-display text-xl font-bold tabular">{stats.seen}</div>
            <div className="text-xs text-muted">of {bank?.total ?? "…"} practised</div>
          </div>
        </Card>
      </motion.div>

      <ToolsCards />

      <Sheet open={examOpen} onClose={() => setExamOpen(false)} title="Target exam">
        <ExamPicker
          value={profile.examId}
          onChange={(examId) => {
            useApp.getState().setProfile({ ...profile, examId });
            setExamOpen(false);
          }}
        />
      </Sheet>
    </motion.div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: string }) {
  return (
    <Card className="p-4">
      <div className={tone}>{icon}</div>
      <div className="mt-2 font-display text-2xl font-bold tabular">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </Card>
  );
}
