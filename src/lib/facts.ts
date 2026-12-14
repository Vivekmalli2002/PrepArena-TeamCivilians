/**
 * Learn → Facts: the Indian Polity 360° revision book as one-line facts, in the book's own order
 * (unit → chapter → section → point). `data/polity-facts.json` is read from the book by
 * `scripts/extract/polity_facts.py`; `prepare-content` copies it to `public/data/facts-polity.json`.
 */
export interface FactBook {
  book: string;
  /** unit number → title */
  units?: Record<string, string>;
  chapters: FactChapter[];
}
export interface FactChapter {
  unit: number;
  no: number;
  lk: string;
  name: string;
  pages: string | null;
  pyq: number | null;
  stars: number;
  sections: { title: string; facts: { n: number; t: string; k: "p" | "t" }[] }[];
}
/** One flat card: the fact, the section it sits under and its stable key. */
export interface FactCard {
  key: string;
  chapter: number;
  section: string;
  text: string;
  /** "p" = a numbered point of the book, "t" = a row of one of its tables / chronologies. */
  kind: "p" | "t";
}
/** known = I remember it; revise = show it again. */
export type FactMark = 1 | 2;

/** A card is keyed by chapter and its position in the chapter, so progress survives reloads. */
export const factKey = (chapter: number, index: number) => `${chapter}.${index}`;

export function chapterCards(c: FactChapter, tables = true): FactCard[] {
  const out: FactCard[] = [];
  let i = 0;
  for (const s of c.sections)
    for (const f of s.facts) {
      i += 1;
      if (f.k === "t" && !tables) continue;
      out.push({ key: factKey(c.no, i), chapter: c.no, section: s.title, text: f.t, kind: f.k });
    }
  return out;
}

export const unitsOfBook = (b: FactBook) => [...new Set(b.chapters.map((c) => c.unit))].sort((a, b) => a - b);

let cache: FactBook | null = null;
let pending: Promise<FactBook> | null = null;
let fetcher: () => Promise<unknown> = async () => {
  const r = await fetch("/data/facts-polity.json");
  if (!r.ok) throw new Error(`Could not load the facts (${r.status})`);
  return r.json();
};

/** Tests read the file from disk instead of the network. */
export function setFactsFetcher(f: typeof fetcher) {
  fetcher = f;
  cache = null;
  pending = null;
}

export function loadFacts(): Promise<FactBook> {
  if (cache) return Promise.resolve(cache);
  pending ??= (fetcher() as Promise<FactBook>)
    .then((b) => (cache = b))
    .catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}
