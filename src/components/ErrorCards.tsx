"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BookX, Check, ChevronRight, Eye, Play, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuestions } from "@/lib/bank";
import { LETTERS } from "@/lib/format";
import { collectMistakes, isMastered } from "@/lib/mistakes";
import { useApp } from "@/lib/store";
import { revisionTest } from "@/lib/tests";
import type { TestConfig } from "@/lib/types";
import { Button, Card } from "./ui";
import { QuestionText } from "./QuestionView";

/**
 * Every question answered wrong or left blank is in the error log. Two things to do with it: Learn (flash cards: flip for the answer and the
 * explanation, "Got it" takes the card out of the log, "Review again" sends it to the back of the deck) or Practice again (a test of the open errors).
 */
export function ErrorCards({ schemeId, start }: { schemeId: string; start: (c: TestConfig | null) => void }) {
  const attempts = useApp((s) => s.attempts);
  const done = useApp((s) => s.mistakeDone ?? {});
  const markDone = useApp((s) => s.toggleMistakeDone);
  const open = useMemo(() => collectMistakes(attempts).filter((m) => !isMastered(m, done)), [attempts, done]);
  const [deck, setDeck] = useState<number[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [cleared, setCleared] = useState(0);

  const { byId } = useQuestions(deck);
  const q = deck?.length ? byId?.get(deck[0]) : undefined;
  const mine = deck?.length ? open.find((m) => m.id === deck[0]) : undefined;

  const begin = () => {
    setDeck(open.map((m) => m.id));
    setFlipped(false);
    setCleared(0);
  };
  const gotIt = () => {
    if (!deck) return;
    markDone(deck[0]);
    setDeck(deck.slice(1));
    setCleared((c) => c + 1);
    setFlipped(false);
  };
  const again = () => {
    if (!deck) return;
    setDeck([...deck.slice(1), deck[0]]);
    setFlipped(false);
  };

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-1.5 font-display font-bold">
            <BookX size={16} className="text-primary" /> Error log
          </h2>
          <p className="text-sm text-muted">{open.length ? `${open.length} wrong answers. Learn them with flash cards, or practise them again.` : "No errors yet. Whatever you get wrong in the practice block is saved here."}</p>
        </div>
        <Link href="/mistakes" className="flex shrink-0 items-center gap-0.5 pt-1 text-sm font-semibold text-primary">
          Full log <ChevronRight size={15} />
        </Link>
      </div>

      {deck === null ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button disabled={!open.length} onClick={begin}>
            <RotateCcw size={16} /> Learn
          </Button>
          <Button variant="outline" disabled={!open.length} onClick={() => start(revisionTest(open.map((m) => m.id), "Practice again · error log", schemeId))}>
            <Play size={16} /> Practice again
          </Button>
        </div>
      ) : !deck.length ? (
        <div className="mt-4 rounded-2xl bg-good-soft p-5 text-center">
          <p className="font-display text-lg font-bold text-good">Log cleared</p>
          <p className="mt-1 text-sm text-muted">You cleared {cleared} {cleared === 1 ? "card" : "cards"}.</p>
          <Button className="mt-3" variant="outline" onClick={() => setDeck(null)}>
            Close
          </Button>
        </div>
      ) : !q ? (
        <div className="skeleton mt-4 h-[260px] rounded-3xl" />
      ) : (
        <>
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="font-semibold tabular">{deck.length} left</span>
            <button onClick={() => setDeck(null)} className="font-semibold text-muted">
              Close
            </button>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={`${q.id}-${flipped}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="mt-2 rounded-3xl border border-hairline bg-glass p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-faint">
                {q.topic} · {flipped ? "Answer" : "Question"}
              </p>
              {!flipped ? (
                <>
                  <QuestionText pyq={q.pyq} text={q.question} className="mt-2" />
                  <ol className="mt-3 space-y-2">
                    {q.options.map((o, i) => (
                      <li key={i} className="flex gap-2.5">
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-hairline text-xs font-bold text-muted">{LETTERS[i]}</span>
                        <span className="pt-0.5">{o}</span>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <div className="mt-2">
                  <div className="flex gap-3 rounded-2xl border-2 border-good bg-good-soft p-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-good text-sm font-bold text-white">{LETTERS[q.answerIndex]}</span>
                    <span className="pt-1 font-semibold">{q.options[q.answerIndex]}</span>
                  </div>
                  {mine && (
                    <p className="mt-2 text-sm text-bad">
                      {mine.yourAnswer == null ? "You left this blank." : `You chose ${LETTERS[mine.yourAnswer]}: ${q.options[mine.yourAnswer]}`}
                    </p>
                  )}
                  <p className="mt-3 text-xs font-bold uppercase tracking-wider text-faint">Explanation</p>
                  <p className="mt-1 leading-relaxed">{q.explanation}</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {!flipped ? (
              <Button size="lg" className="col-span-2" onClick={() => setFlipped(true)}>
                <Eye size={18} /> Show answer
              </Button>
            ) : (
              <>
                <Button size="lg" variant="outline" onClick={again}>
                  <RotateCcw size={17} /> Review again
                </Button>
                <Button size="lg" onClick={gotIt}>
                  <Check size={18} /> Got it
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
