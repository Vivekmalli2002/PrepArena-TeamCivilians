# Team Civilians — APPSC CBT practice (Phase 1)

**Live:** https://prep-arena-team-civilians-zo64.vercel.app/ (Vercel Hobby · auto-deploys from `main`)

An installable, offline-first practice PWA for Andhra Pradesh government-exam (APPSC) aspirants.
Phase 1 is fully client-side: no backend, no login. Each student's progress lives in their browser.
The original build brief is in [`docs/BRIEF.md`](docs/BRIEF.md).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000 (validates content first)
npm test           # content pipeline, corrections, scoring, CBT rules, spaced repetition, migration
npm run build      # static export to out/ + service worker (out/sw.js)
npm run content:audit   # regenerates docs/content-audit.md
```

**Deploy (free):** the repo is connected to Vercel (Hobby plan); every push to `main` redeploys.
Vercel Hobby is for non-commercial use — before charging for premium (Phase 2), move to Cloudflare Pages
(free, commercial use allowed: build `npm run build`, output `out`) or upgrade to Vercel Pro.

## What's in Phase 1

| Screen | Route | Notes |
|---|---|---|
| Onboarding / Home | `/` | Target exam + optional name (local profile), continue / up next, five daily study slots (pick a topic, 10 questions before study and 10 after, bedtime mistakes round), full mock, quick stats |
| Test catalog | `/tests` | Topics (sets of ~25, progress ring, best score, sub-topics when tagged), topic + full mocks, custom builder |
| Error log book | `/mistakes` | Every wrong/blank question until answered correctly; reason tags (auto-guessed, yours win), your own note per question, repeat-miss and blank filters, search, sort, weakest topics, retry 10/25/50, mark as mastered, CSV export |
| CBT player | `/play` | Instructions screen, TCS-iON style palette (5 statuses), countdown + per-question timer, pause / resume / restart, Save & Next, Mark & Next, Clear, jump, auto-submit at 00:00, keyboard shortcuts on desktop |
| Results + review | `/results?id=` | Net score with negative marking, accuracy, time vs target, by-topic, personal-best confetti, filterable solutions |
| Progress | `/progress` | Topic mastery, 3 weakest topics with "Practise this", score trend, pace, 14-day streak, history |
| Learn | `/learn` | Flashcards (due deck first), saved questions, spaced-repetition revision set with due dates |
| PWA | — | Manifest + icons, precaching service worker (works offline), install prompt after the first good session |

**Modes.** *Practice*: self-paced (count-up clock), the answer locks on tap and the key and explanation show at once.
*Exam*: like the real CBT. Nothing counts until Save & Next, there's no feedback until submit, and the countdown auto-submits.

**Marking schemes:** +1/−⅓ (APPSC default), +2/−0.66, +1/−0.25, no negative. Pick one per test.

## Exams & notifications

`/exams` and `/exams/<id>` summarise each 2026 APPSC notification (in [`docs/notifications/`](docs/notifications/)):
vacancies and pay, application window (with a live open/closed badge), eligibility and age relaxation, fees, exam
pattern, negative marking, selection process, minimum qualifying marks and the paper-wise syllabus. Data lives in
`src/content/notifications.ts`; only what the notifications state is recorded. Real cut-offs appear only after results.


All eight APPSC exams are selectable; **Group-2, AEE PCB and AEE PR & Tribal Welfare** are the launch priority and are listed first.
`src/content/catalog.ts` maps Exam ↔ Paper → Subject → Unit, transcribed from the YUDDAM 2027 overlap masters in
[`docs/syllabus/`](docs/syllabus/). Papers are shared many-to-many: the common GS Paper-I (AEE, ASWO/ATWO, Endowment EO)
and AEE Paper-II (common to R&B, Irrigation, PR & TW, each with its own Paper-III). Home shows "Your papers" with
"shared with" badges and each subject's units with the other exams that cover them.

## Content

- Source: `content/team-civilians-questions.json` (1,193 questions). **Never edited by the pipeline.**
- Corrections: `content/corrections.json` — watermark stripping, removal of the "Question not attempted" option,
  topic merges, and a `quarantine` list (with a reason per id) of questions withdrawn until an editor fixes them.
  The build fails if a correction would change any keyed answer.
- `scripts/prepare-content.mjs` validates, applies corrections, hides exact duplicates and publishes
  `public/data/index.json` (~11 KB: topics → ids) plus one content-hashed file per topic, loaded on demand.
- `docs/content-audit.md` (`npm run content:audit`) shows before → after and what still needs an editor.
- **Structured question banks** live in `data/questions/<subject>.json` (structured from the source books per the structuring spec) with
  stable string ids mapped to integer ids in `data/questions/_ids.json`. Each item records its source page, the original key letter and a
  `keyCheck` status; items whose key could not be confirmed (`source-only`, `conflict-trusted-explanation`, …) are published as *withdrawn*
  and never reach a test until an editor confirms them. Items dropped during structuring are listed with reasons in `*.dropped.json`.
- **Anti-repeat tests:** mocks, topic mocks and custom tests prefer questions the student has not seen (then the longest-unseen), never repeat a
  question inside one test, shuffle question order, and shuffle option order for display only (answers and scoring keep the original option
  index). Options that refer to each other ("All of the above", "1 and 2 only", "(a)-(iii)…") keep their printed order.
- **Bulk extraction** (`scripts/extract/`): `civil_columns.py` reads the layout-preserved two-column Civil Engineering volumes by finding each
  page's gutter, then recognises question blocks by their running numbers and validates each one (stem, four distinct options, keyed answer).
  Items that pass go to `data/questions/civil-vol*.json` (live); items that fail any check go to `data/review/*-flagged.json` with the reasons.
  Books whose text export has interleaved columns (GS books, APPSC EM book, PYQ book) are written review-only to `data/review/` with the flag
  `layout-interleaved` and are never published until re-extracted from the original PDFs.
- Withdrawn questions stay in the topic files so old results can still be reviewed (with a note), but never appear in tests.
- **Editorial overrides** (`overrides` in corrections.json) rewrite a broken stem or key with a recorded reason;
  the app shows “Revised by Team Civilians” under the explanation.
- **Original questions** live in `content/authored/<subject>.json` and are generated by `scripts/authoring/*.py`
  (`cd scripts/authoring && python3 <subject>.py`). Keys are given as answer text, duplicates are rejected and numerical
  answers are computed in code. They are tagged “Team Civilians original” and listed in the audit for editor sign-off.
- The bank is multi-subject; tests, mocks and the daily quiz are scoped to the subjects of the student's exam, and
  full mocks give each subject an equal share of seats.
- Topics and sub-topics come from the data, and `subtopic` is supported as soon as questions carry it.

## Learning features

- **Spaced repetition** (`src/lib/srs.ts`): a wrong answer puts a question in the revision set, due now. Each right answer
  (in a test or a flashcard "Got it") moves it up a box: due again in 1 → 3 → 7 → 16 days, then it graduates.
- **Backup**: Home → Study tools → Progress → "Your data" downloads a JSON backup and restores it (validated, with a confirmation).
- Statement questions ("1. … 2. …", "Statement-I : …", "Assertion (A) …") are laid out line by line at display time only. A test checks that no character of any question is lost.

## Code map

```
src/app/            routes (each page is a thin server shell around a client screen)
src/components/     UI kit (glass cards, sheet, segmented, rings), QuestionView, PwaManager
src/lib/store.ts    zustand stores: app data (tc-app) + live test session (tc-session, written every second)
src/lib/tests.ts    builders: topic sets, topic/full mocks, daily quiz (seeded by date), custom, weak-area, revision
scripts/extract/build_mech.py   YCT Mechanical Vol-1 Material Science + Vol-2 Thermodynamics -> AEE PCB Paper-II banks
scripts/extract/build_chem.py     Chemical Engineering YCT -> process calculations, thermodynamics of real systems, materials of construction, pollution control for AEE PCB (needs chem_columns.py)
scripts/extract/build_drawing.py  Engineering Drawing MCQs with explanations -> drawing-survey bank (14 syllabus units, per-exam)
src/lib/slots.ts    study slots: 5 a day, topic chosen per slot, 10 questions before study + 10 after, bedtime round from the day's mistakes
src/lib/scoring.ts  marking schemes + pure scoring
scripts/            content validation/audit, service-worker generator
```

Stored attempts keep only question ids, responses and a snapshot of the answer key, so a later fix to the bank doesn't rewrite past results.


## Civil chapters, exam-pattern mocks and weightage

- **Chapters.** Civil questions are filed under the chapter list in `data/civil-chapters.json` (from the supplied
  *Civil Engineering Chapter List*), one subject per heading, chapters in document order. Book questions stay where the YCT index puts them: each YCT heading
  (`scripts/extract/civil_yct.py`) may only go to the chapters listed for it, keywords pick among those. YCT headings with no chapter
  in the list (Building Construction, Bridge, Tunnel & Docks) stay under "Other civil" with the YCT heading as sub-topic; previous-paper questions are placed by nearest neighbours + keyword rules (`scripts/extract/civil_classify.py`,
  rules in `civil_rules.py`, written back by `civil_apply.py`). Chapter placement of previous-paper questions is
  automatic (self-test about 68 % chapter / 86 % subject agreement); the original unit or exam is kept as `bookUnit` / sub-topic.
- **Weightage.** `scripts/extract/civil_weights.py` measures how many questions each subject and chapter had in real
  AEE (civil) papers and writes `src/content/civilWeights.json`. The notifications do not publish per-topic counts, so these
  are measured shares, not official ones.
- **Mocks.** `src/content/patterns.ts` defines paper patterns (AEE Paper-2/3, Group-2 screening, AEE Paper-1) with the
  basis stated on screen; "Customise" lets the student pick the number of questions per section. The Custom builder takes
  any number up to what is available and can follow the weightage.

## Exam calendar

`/calendar` (the "Calendar" tab in the bottom bar; the Progress page moved to Home → Study tools) shows the announced exam dates (`src/content/exam-dates.ts`: Group-1 Prelims Sun 24 Jan 2027, Group-2 Prelims Sun 21 Feb 2027; every other exam
is listed as "date not announced yet" until its `date` is filled in), days remaining to each, and month grids from today to the last announced exam
with the 60-day Mains plan laid onto its dates (Day 1 = Wed 11 Nov 2026). A date gets a ✅ when its plan day is fully ticked in the Group-I Mains
checklist, or when the learner marks it done (any day that has started, including the free days before an exam). The summary at the top says how many
plan days are done, ahead and behind. Logic: `src/lib/calendar.ts`; manual marks are stored in `calDone` and are part of backup/restore.

## Subjects checklist

`/checklist` lists every paper of the chosen exam with its subjects (`src/lib/syllabus.ts`, from the catalog's papers; a subject is listed when
at least one of its units belongs to the exam, and practice buckets such as "Technical Subjects Numericals" are left out). A subject is identified by
its id (`history`, `env`, `civil-fm`), not by the exam, so **ticking it in one exam strikes it off (green line) in every exam whose papers carry it**
(Environmental Science in the common GS paper and in AEE PR & TW Paper-3, AP & Indian History in ASWO and Group-2, …). Each exam's total counts a
subject once even if two papers list it. Progress is stored in the app's `syll` and is part of backup/restore. A subject is ticked as a whole: an
exam that studies only some of its units (ASWO takes only Disaster Management from Environmental Science) shares the same tick.

## Group-I Mains checklist

`/mains` is the **60-day PYQ-recurrence checklist**: one theme a day (two a day on days 55-60; days 49-54 are rewrite sprints), from
Wed 11 Nov 2026 (the day after the plan was set up) to Sat 9 Jan 2027. The learner reads the day's past questions and expected questions in the offline theme-dossier booklet and
ticks them here; a ticked question is struck through. The start date is `START` in `scripts/extract/mains_schedule.py`. A day has one "read the past questions" item and the **top 5 expected questions** (with the dossier's HIGH / MED chance
rating); the "next 7" reserve questions can also be ticked but do not count. Today's day is highlighted, earlier unfinished days show as
pending, and "Continue" jumps to the first unfinished day.

- Data: `src/content/mains-schedule.json`, built from the three booklets with
  `python3 -I scripts/extract/mains_schedule.py <Booklet_1.pdf> <Booklet_2.pdf> <Booklet_3.pdf>` (contents table → days and themes,
  "Top 5" and "Next 7" tables → questions; the script asserts 24 + 24 + 12 themes with 5 + 7 questions each).
- Logic: `src/lib/schedule.ts` (progress, today's plan day). Progress is stored in the app's `sched` (item key → time ticked), which
  is part of backup/restore.
- The earlier Paper → subject → theme checklist, the UPSC mapping and the hand-written model answers were removed.

## YCT general-studies chapters

The YCT history, geography, science and environment books used to sit in a few coarse topics. `scripts/extract/gs_topics.py` re-files each YCT question into a finer chapter (keyword scoring on question, options and explanation) and writes `data/gs-topics.json` (question id → chapter); `scripts/prepare-content.mjs` applies it. Only YCT books are touched: Shyam mock-test, TSPSC and other sources keep their own topics. Questions that match no chapter go to an "other questions" bucket. Re-run `python3 -I scripts/extract/gs_topics.py` after editing the patterns.

## Environmental Science chapters

Every Environmental Science question is filed under a numbered chapter of the PCB AEE Paper-II / consolidated syllabus (10 units, e.g. "4.7 Wastewater treatment: ASP, trickling filters, oxidation ponds, septic tanks, sludge"). `scripts/extract/env_chapters.py` scores each question's text against the chapter keyword lists and writes `data/env-topics.json` (question id → [chapter, unit]); `scripts/prepare-content.mjs` applies it and keeps the source's own topic as `srcTopic`. Chapters sort in syllabus order inside their unit, and the unit is what the exam filter uses. After adding a book run `node scripts/prepare-content.mjs`, then `python3 -I scripts/extract/env_chapters.py`, then `node scripts/prepare-content.mjs` again.

## Chapters for the other general-studies subjects

Polity, History, Economy, Geography, Science & Technology, Society, Mental Ability and Current Affairs each had a large catch-all topic (e.g. 860 questions in "Indian polity & constitution"). `scripts/extract/subject_chapters.py` re-files those questions under syllabus chapters (e.g. "1.3 Fundamental Rights", "5.2 Panchayati Raj (73rd Amendment)", "2.4 Vijayanagara Empire & Krishnadevaraya") and writes `data/subject-topics.json`; `scripts/prepare-content.mjs` applies it and keeps the old topic as `srcTopic`. History, Geography, Science and Economy questions go into the chapters those subjects already had, so nothing is duplicated; topics that already were chapters are untouched. Order: `node scripts/prepare-content.mjs`, `python3 -I scripts/extract/subject_chapters.py`, `node scripts/prepare-content.mjs`.

## Chapters in the quiz pickers

The question bank has hundreds of topics, so the Tests tab, the custom-test builder and the flashcard decks list book-style chapters instead (about 8–10 per general-studies subject; e.g. History → Ancient India, Medieval India, Modern India, AP history …). `data/chapter-groups.json` maps topic names to chapters (first matching rule wins; rule order is the display order; `numericals` are grouped by their source subject); `scripts/prepare-content.mjs` writes `chapter` on each topic and `chaptersBank()` in `src/lib/bank.ts` merges a chapter's topics for the screens. Opening a chapter lists its topics as sub-topics, so a single topic can still be practised. Subjects without rules (the Civil, Mechanical and Drawing chapters) are shown as they are. Edit the rules to move a topic.

## CBRT practice (question-bank units)

`/cbrt` is a separate daily practice in the TCS iON exam style: the student picks a subject, unit and chapters, sets the number of questions (daily target 150–200, any number up to what is available), chooses exam (timed) or practice mode and starts. Every question has an explanation.

The questions come from the unit PDFs of the "YUDDAM 2027 / Last Minute IAS" question banks. To add one:

1. Add an entry for it to `data/qb-units.json` (subject id, the syllabus unit its questions belong to, and the topic each chapter is filed under).
2. `python3 -I scripts/extract/qb_unit.py <unit.pdf> <config-name>` writes `data/questions/qb-<config-name>.json` and checks that every question has four options, a key that agrees with the explanation, and an explanation.
3. `node scripts/prepare-content.mjs` publishes them: the questions join the normal bank (e.g. under Polity → Panchayati Raj) and `public/data/cbrt.json` lists them for the CBRT screen.

Unit questions are never hidden as duplicates of older questions, so a unit always practises in full.

## Hiding repeated questions

`scripts/extract/concept_repeats.py` finds questions that test the same fact in other words (TF-IDF similarity of the stem plus the correct answer) and hides all but the best of each group: question-bank units first, then our own APPSC-pattern questions, then Shyam Group-2 mocks, then the rest, preferring the fullest explanation. `--apply` writes `data/repeats.json` (hidden id → kept id); `scripts/prepare-content.mjs` marks them "duplicate" (still in the topic file, so old results open). Without `--apply` it only reports how many each subject would lose. Question-bank unit questions are never hidden. None is applied at the moment (Polity's old questions were retired instead).

## Retiring an old question bank

`data/retired.json` replaces a subject's old questions by a new bank: every question of the subject whose source does not start with one of `keepSources` is withdrawn (it stays in its topic file, so old results still open, but it is never offered). Polity and Geography are retired this way (`keepSources: ["YUDDAM"]`, the question-bank units). To bring the old questions back, delete the subject's entry and rebuild. Question-bank questions that are real previous-year questions carry `pyq: true` and show a "PYQ" badge in the player, results, flashcards and mistakes.

## Polity practice order

`data/polity-index.json` is the practice-order index for Polity ("Indian Polity 360°": 95 chapters in APPSC Group-II Units 6–10, with Laxmikanth chapter numbers and pages). Polity topics are named `Ch <n> · <chapter> (LK <lk>)` and grouped into the five units by `data/chapter-groups.json`, so the quiz pickers, custom tests, flashcards and CBRT practice list Polity in the order of the index (Unit 6 → 10, chapter 1 → 95). A question-bank unit PDF is attached to the index by giving each of its chapters the index chapter number in `data/qb-units.json` (Unit 10: Panchayati Raj = Ch 92, Municipalities = Ch 93, Scheduled and Tribal Areas = Ch 94, Co-operative Societies = Ch 95).

## Learn → Facts (Polity 360° as one-line flashcards)

The Learn tab opens on **Facts**: the *Indian Polity 360°* revision book as single-line cards, chapter by chapter in the book's own
order (Units 6–10, chapters 1–95). Each card is one fact; the student taps **I remember** or **Revise again**, and the marks are
saved (and included in backup/restore). The chapter drop-down shows how many facts of each chapter are remembered, the app resumes at
the first fact not yet remembered, and **To revise** collects every fact marked for revision. A **List** view shows the whole chapter
in order; **Table rows** switches the book's tables, chronologies and profile cards (one line per row) on or off.

- `scripts/extract/polity_facts.py <book.pdf>` reads the book into `data/polity-facts.json` (numbered points → facts; table rows,
  chronologies and profile cards → one line each, e.g. "Basic structure — Meaning: …; Leading case: Kesavananda Bharati (1973)").
  The file is committed; `prepare-content` copies it to `public/data/facts-polity.json`.
- A card's key is `chapter.index`, so re-reading an updated book keeps marks as long as the chapter's order is unchanged.
- The old question flashcards are still there as **Q cards** for the subjects that have no fact book yet.
- A new subject book in the same layout can be added the same way (a second JSON and loader entry).

## Polity question bank: Units 6–9 (filed by the Polity 360 index)

Units 6–9 of the YUDDAM 2027 Polity question bank (491 questions: 75 + 82 + 90 + 244, 132 of them previous-year questions) are imported
like Unit 10, but filed by the **index** instead of by the PDF's coarse chapter groups: `data/qb-units.json` entries `polity-unit6` …
`polity-unit9` have `"index": true`, and `scripts/extract/qb_unit.py` files every question under a chapter of the Polity 360 index
(`Ch 5 · Preamble of the Constitution (LK 5)`):

1. the PDFs speak in Laxmikanth chapters ("Chapters 3–7, 95", "Part 2 · Preamble (Chapter 5)"); `data/polity-index.json` maps each LK
   number to its index chapter;
2. a Part that names one chapter files its questions there; a Part that names several (or an "Extra Expected Set") is split by the
   keywords of `data/polity-chapter-keywords.json` (first among the Part's chapters, then among all chapters on a clear stem hit);
   `partChapters` in the config pins a Part by hand (used for the Unit 9 current-affairs add-ons);
3. what no keyword places goes to "Ch N.5 · Unit U — other questions", at the end of its unit.

Questions asked in two units sit under one chapter (Centre–State relations has the Unit 8 and the Unit 9 questions), and a body asked in the
wrong unit moves to its own chapter (CAT / NGT asked in Unit 8 sit in "Ch 39 · Tribunals"). Re-run with
`python3 -I scripts/extract/qb_unit.py <pdf> polity-unit6` (etc.) after editing the keywords. Every question is checked: four options, a key
that agrees with its explanation, an explanation.

## Geography question bank (YUDDAM 2027 Complete Practice Book)

The Geography Complete Practice Book (11 units + a "Places in the News 2025–26" annex: 817 questions, 188 of them real APPSC G1/G2/CBRT
previous-year questions) is imported as `data/questions/qb-geography-unit1.json` … `unit12.json` by
`python3 -I scripts/extract/qb_geo.py <book.txt>` (the text of the PDF; `--report` prints the counts without writing). The book is one text, so the
reader splits it at each unit's "COMPLETE UNIT" banner and checks every question: four options, the key on the unit's Answer Key page,
the "Correct answer: (X) <option>" line of the explanation (letter *and* option text), and the cover table's question and PYQ counts. The run
that imported the book found no problem in any of the 817 questions.

Filing: the **unit is the chapter group** ("Unit 6 · India Physiography and Drainage" in Tests, custom tests, Learn and CBRT practice) and the
**part is the topic** (`6.2 The Himalaya`), numbered `unit.part` so they sort in the book's order; the one-liner drills at the end of a unit follow
its last part. "Match the following" tables are rebuilt as List-I / List-II. Previous-year questions show the "PYQ" badge and name their paper
in the source. The old Geography questions (3,627) are retired: `data/retired.json` keeps only the book's units live, and the old ones stay in their files
(old results still open). Delete the `geography` entry and rebuild to bring them back.

## Economy question bank (YUDDAM 2027 Indian & AP Economy Complete Practice Book)

The Economy Complete Practice Book (11 units + a "Current Economy 2026" annex: 706 questions, 191 of them real APPSC G1/G2/G2 Mains
previous-year questions) is imported as `data/questions/qb-economy-unit1.json` … `unit12.json` by
`python3 -I scripts/extract/qb_eco.py <book.txt>` (the text of the PDF; `--report` prints the counts without writing). The reader splits the
book at each unit's "COMPLETE UNIT" banner and checks every question: four options, the key on the unit's Answer Key page, the
"Correct answer: (X) <option>" line of the explanation (letter *and* option text), and the cover table's question and PYQ counts. The run that
imported the book found no problem in any of the 706 questions. (The text of the PDF can carry a control character where a hyphen was lost;
the reader turns it back into "-".)

Filing: the **unit is the chapter group** ("Unit 5 · Money, Banking, Markets and Inflation") and the **part is the topic** (`5.2 …`), as for
Geography. The old Economy questions (2,873) are still live next to the book until you decide to retire them (`data/retired.json`, entry
`economy`, keeps only the YUDDAM units live; delete the entry to bring them back).
