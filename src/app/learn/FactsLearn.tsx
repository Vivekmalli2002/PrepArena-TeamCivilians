"use client";

import { motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Layers, ListChecks, RefreshCw, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { chapterCards, loadFacts, type FactBook, type FactCard, type FactMark } from "@/lib/facts";
import { useApp } from "@/lib/store";
import { Button, Card, Chip, Segmented, cx } from "@/components/ui";

type Scope = number | "revise";
type View = "cards" | "list";

/** Learn → Facts: the Indian Polity 360° book as one-line flashcards, chapter by chapter in the book's order. */
export function FactsLearn() {
  const [book, setBook] = useState<FactBook | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadFacts().then(
      (b) => alive && setBook(b),
      (e: Error) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, []);
  if (error) return <Card className="mt-4 p-8 text-center text-muted">{error}</Card>;
  if (!book) return <div className="skeleton mt-4 h-[340px] rounded-3xl" />;
  return <FactsDeck book={book} />;
}

function FactsDeck({ book }: { book: FactBook }) {
  const marks = useApp((s) => s.factMarks);
  const markFact = useApp((s) => s.markFact);

  const all = useMemo(() => book.chapters.flatMap((c) => chapterCards(c, true)), [book]);
  const byChapter = useMemo(() => {
    const m = new Map<number, FactCard[]>();
    for (const c of all) (m.get(c.chapter) ?? m.set(c.chapter, []).get(c.chapter)!).push(c);
    return m;
  }, [all]);
  const known = useMemo(() => {
    const m = new Map<number, number>();
    for (const [k, v] of Object.entries(marks)) if (v === 1) m.set(Number(k.split(".")[0]), (m.get(Number(k.split(".")[0])) ?? 0) + 1);
    return m;
  }, [marks]);
  const reviseCount = useMemo(() => Object.values(marks).filter((v) => v === 2).length, [marks]);

  const [scope, setScope] = useState<Scope>(() => {
    // Resume where the student stopped: the first chapter that is not fully remembered.
    const open = book.chapters.find((c) => (byChapter.get(c.no)?.length ?? 0) > (known.get(c.no) ?? 0));
    return open?.no ?? 1;
  });
  const [tables, setTables] = useState(true);
  const [view, setView] = useState<View>("cards");
  const [nonce, setNonce] = useState(0);

  const build = () => {
    const base = scope === "revise" ? all.filter((c) => marks[c.key] === 2) : (byChapter.get(scope) ?? []);
    const cards = tables ? base : base.filter((c) => c.kind === "p");
    const first = cards.findIndex((c) => marks[c.key] !== 1);
    return { cards, pos: scope === "revise" ? 0 : first < 0 ? 0 : first };
  };
  const deckKey = `${scope}:${tables}:${nonce}`;
  const [deck, setDeck] = useState(() => ({ key: deckKey, ...build() }));
  if (deck.key !== deckKey) setDeck({ key: deckKey, ...build() });
  const { cards, pos } = deck;
  const setPos = (p: number) => setDeck((d) => ({ ...d, pos: p }));
  const card = cards[pos];
  const finished = cards.length > 0 && pos >= cards.length;
  const chapter = typeof scope === "number" ? book.chapters.find((c) => c.no === scope) : undefined;

  const mark = (m: FactMark) => {
    if (!card) return;
    markFact(card.key, m);
    setPos(pos + 1);
  };
  const go = (n: number) => setScope(n);
  const nextChapter = chapter ? book.chapters.find((c) => c.no === chapter.no + 1) : undefined;
  const doneHere = cards.filter((c) => marks[c.key] === 1).length;
  const reviseHere = cards.filter((c) => marks[c.key] === 2).length;

  const units = [...new Set(book.chapters.map((c) => c.unit))].sort((a, b) => a - b);
  const unitTitle = (u: number) => `Unit ${u}${book.units?.[String(u)] ? ` · ${book.units[String(u)]}` : ""}`;

  return (
    <div className="mt-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-faint">Chapter · in book order</span>
          <select
            value={scope === "revise" ? "" : scope}
            onChange={(e) => e.target.value && go(Number(e.target.value))}
            aria-label="Chapter"
            className="h-12 w-full rounded-2xl border border-hairline bg-glass px-3 text-base outline-none focus:border-primary"
          >
            {scope === "revise" && <option value="">Revise list</option>}
            {units.map((u) => (
              <optgroup key={u} label={unitTitle(u)}>
                {book.chapters
                  .filter((c) => c.unit === u)
                  .map((c) => (
                    <option key={c.no} value={c.no}>
                      Ch {c.no} · {c.name} — {known.get(c.no) ?? 0}/{byChapter.get(c.no)?.length ?? 0}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <Chip on={scope === "revise"} onClick={() => setScope("revise")} className={cx(!reviseCount && "opacity-50")}>
            To revise <span className="ml-1 opacity-70 tabular">{reviseCount}</span>
          </Chip>
          <Chip on={tables} onClick={() => setTables((t) => !t)}>
            Table rows
          </Chip>
        </div>
      </div>

      {chapter && (
        <p className="mt-3 text-sm text-muted">
          <b className="text-fg">
            Ch {chapter.no} · {chapter.name}
          </b>{" "}
          · Laxmikanth LK {chapter.lk}
          {chapter.pages ? ` (pp. ${chapter.pages})` : ""}
          {chapter.pyq != null ? ` · ${chapter.pyq} PYQs ${"★".repeat(chapter.stars)}` : ""}
        </p>
      )}

      <Segmented
        label="Facts view"
        className="mt-3 max-w-[16rem]"
        value={view}
        onChange={setView}
        options={[
          { value: "cards", label: <span className="inline-flex items-center gap-1.5"><Layers size={15} /> Cards</span> },
          { value: "list", label: <span className="inline-flex items-center gap-1.5"><ListChecks size={15} /> List</span> },
        ]}
      />

      {!cards.length ? (
        <Card className="mt-4 p-8 text-center text-muted">
          {scope === "revise" ? "Nothing to revise yet. Tap “Revise again” on a fact and it is collected here." : "No facts in this chapter."}
        </Card>
      ) : view === "list" ? (
        <Card strong className="mt-4 divide-y divide-hairline overflow-hidden">
          {cards.map((c, i) => (
            <button
              key={c.key}
              onClick={() => {
                setPos(i);
                setView("cards");
              }}
              className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-hairline"
            >
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-hairline text-[11px] font-bold tabular text-muted">{i + 1}</span>
              <span className="min-w-0 flex-1">
                {(i === 0 || cards[i - 1].section !== c.section) && c.section && (
                  <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wider text-faint">{c.section}</span>
                )}
                <span className="block leading-snug">{c.text}</span>
              </span>
              {marks[c.key] === 1 && <Check size={16} className="mt-1 shrink-0 text-good" aria-label="Remembered" />}
              {marks[c.key] === 2 && <RotateCcw size={16} className="mt-1 shrink-0 text-warn" aria-label="To revise" />}
            </button>
          ))}
        </Card>
      ) : finished ? (
        <Card strong className="mt-4 p-8 text-center">
          <h2 className="font-display text-2xl font-bold">{scope === "revise" ? "Revise list done" : "Chapter complete"}</h2>
          <p className="mt-2 text-muted">
            <b className="text-fg">{doneHere}</b> remembered
            {reviseHere ? (
              <>
                {" "}
                · <b className="text-fg">{reviseHere}</b> to revise
              </>
            ) : null}{" "}
            of {cards.length}.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="soft" onClick={() => setNonce((x) => x + 1)}>
              <RefreshCw size={17} /> Go through it again
            </Button>
            {nextChapter && <Button onClick={() => go(nextChapter.no)}>Next chapter <ChevronRight size={17} /></Button>}
          </div>
        </Card>
      ) : (
        <>
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="font-semibold tabular">
              Fact {pos + 1} <span className="text-muted">/ {cards.length}</span>
            </span>
            <span className="text-muted tabular">{doneHere} remembered</span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-hairline">
            <motion.div className="h-full bg-primary" animate={{ width: `${(pos / cards.length) * 100}%` }} />
          </div>
          <motion.div key={card.key} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
            <Card strong className="mt-4 flex min-h-[260px] flex-col p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-wider text-faint">
                {scope === "revise" ? `Ch ${card.chapter} · ` : ""}
                {card.section || "Facts"}
                {card.kind === "t" ? " · table" : ""}
              </p>
              <p className="my-auto py-6 text-[21px] font-semibold leading-snug sm:text-2xl">{card.text}</p>
              {marks[card.key] && (
                <p className="text-xs font-semibold text-muted">{marks[card.key] === 1 ? "✓ Marked as remembered" : "↻ Marked to revise"}</p>
              )}
            </Card>
          </motion.div>
          <div className="mt-4 grid grid-cols-[auto_1fr_1fr_auto] gap-2">
            <Button variant="outline" aria-label="Previous fact" disabled={pos === 0} onClick={() => setPos(pos - 1)}>
              <ChevronLeft size={18} />
            </Button>
            <Button variant="outline" onClick={() => mark(2)}>
              <RotateCcw size={16} /> Revise again
            </Button>
            <Button onClick={() => mark(1)}>
              <Check size={17} /> I remember
            </Button>
            <Button variant="outline" aria-label="Next fact" onClick={() => setPos(pos + 1)}>
              <ChevronRight size={18} />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
