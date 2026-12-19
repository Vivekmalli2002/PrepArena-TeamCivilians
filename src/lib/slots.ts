import type { CbrtItem } from "./cbrt";
import { preferFresh } from "./tests";
import { scoreResponses, schemeById } from "./scoring";
import type { Attempt, QStat, TestConfig } from "./types";

/** The six practice blocks of a day: 30 expected questions each, two blocks per subject. */
export const BLOCK_SIZE = 30;
export const SLOTS = [
  { id: 1, label: "Block 1", subject: "Polity" },
  { id: 2, label: "Block 2", subject: "Economy" },
  { id: 3, label: "Block 3", subject: "Geography" },
  { id: 4, label: "Block 4", subject: "Polity" },
  { id: 5, label: "Block 5", subject: "Economy" },
  { id: 6, label: "Block 6", subject: "Geography" },
] as const;
export const DAY_TARGET = SLOTS.length * BLOCK_SIZE;
/** Speed target: a block is timed at 45 seconds a question (the real paper allows about a minute). */
export const SECONDS_PER_Q = 45;
export const REVISION_MAX = 60;

const prefix = (day: string, slot: number) => `slot:${day}:${slot}:`;

/** Finished attempts of one block today, oldest first. */
export function slotAttempts(attempts: Attempt[], day: string, slot: number): Attempt[] {
  return attempts.filter((a) => a.config.key.startsWith(prefix(day, slot))).sort((x, y) => x.finishedAt - y.finishedAt);
}

export interface SlotState {
  slot: number;
  attempts: Attempt[];
  asked: number;
  correct: number;
  /** Score of the latest round. */
  last?: { correct: number; asked: number };
}

export function slotState(attempts: Attempt[], day: string, slot: number): SlotState {
  const list = slotAttempts(attempts, day, slot);
  let asked = 0;
  let correct = 0;
  let last: SlotState["last"];
  for (const a of list) {
    const s = scoreResponses(a.responses, a.key, schemeById(a.config.schemeId));
    asked += a.config.qids.length;
    correct += s.correct;
    last = { correct: s.correct, asked: a.config.qids.length };
  }
  return { slot, attempts: list, asked, correct, last };
}

/** Questions answered today across all blocks. */
export function dayTotal(attempts: Attempt[], day: string): number {
  return attempts.filter((a) => a.config.key.startsWith(`slot:${day}:`)).reduce((n, a) => n + a.config.qids.length, 0);
}

/**
 * 30 expected (non-PYQ) questions of the block's subject from the bank. Questions already used in any block today are left out, and
 * unseen questions come first, then the ones answered longest ago.
 */
export function blockQuiz(
  items: CbrtItem[],
  attempts: Attempt[],
  qstats: Record<number, QStat>,
  day: string,
  slot: number,
  schemeId: string,
  isActive: (id: number) => boolean = () => true,
): TestConfig | null {
  const def = SLOTS.find((s) => s.id === slot);
  if (!def) return null;
  const usedToday = new Set(attempts.filter((a) => a.config.key.startsWith(`slot:${day}:`)).flatMap((a) => a.config.qids));
  const round = slotAttempts(attempts, day, slot).length + 1;
  const ids = items.filter((x) => x.subject === def.subject && !x.pyq && isActive(x.id) && !usedToday.has(x.id)).map((x) => x.id);
  const qids = preferFresh(ids, qstats).slice(0, BLOCK_SIZE);
  if (!qids.length) return null;
  return {
    kind: "slot",
    key: `${prefix(day, slot)}${round}`,
    title: `${def.label} · ${def.subject} · expected questions`,
    subtitle: `${qids.length} questions`,
    mode: "exam",
    schemeId,
    durationSec: qids.length * SECONDS_PER_Q,
    qids,
  };
}

export const revisionPrefix = (day: string) => `rev:${day}:`;

/** Revision rounds finished today, oldest first. */
export const revisionAttempts = (attempts: Attempt[], day: string) =>
  attempts.filter((a) => a.config.key.startsWith(revisionPrefix(day))).sort((x, y) => x.finishedAt - y.finishedAt);

/**
 * Step 2: today's errors. A question missed or left blank in a block stays here until it is answered correctly in a revision round,
 * the same rule the error log uses.
 */
export function missedToday(attempts: Attempt[], day: string, isActive: (id: number) => boolean = () => true): number[] {
  const todays = attempts
    .filter((a) => a.config.key.startsWith(`slot:${day}:`) || a.config.key.startsWith(revisionPrefix(day)))
    .sort((x, y) => x.finishedAt - y.finishedAt);
  const open = new Set<number>();
  for (const a of todays) {
    a.config.qids.forEach((id, i) => {
      const r = a.responses[i];
      if (r != null && r === a.key[i]) open.delete(id);
      else open.add(id);
    });
  }
  return [...open].filter(isActive);
}

/** Revision round: the open errors of today, explanation shown after each answer. Null when nothing is left to revise. */
export function revisionQuiz(attempts: Attempt[], day: string, schemeId: string, isActive: (id: number) => boolean = () => true): TestConfig | null {
  const qids = missedToday(attempts, day, isActive).slice(0, REVISION_MAX);
  if (!qids.length) return null;
  return {
    kind: "revision",
    key: `${revisionPrefix(day)}${revisionAttempts(attempts, day).length + 1}`,
    title: "Revise today's errors",
    subtitle: `${qids.length} questions you missed, with explanations`,
    mode: "practice",
    schemeId,
    durationSec: 0,
    qids,
  };
}
