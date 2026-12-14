"""
Parses a YUDDAM 2027 / Last Minute IAS "Question Bank" unit PDF (questions in CBRT style, an Answer Key page and "Answer Explanations")
into data/questions/qb-<name>.json (structured bank format) and checks it: every question has 4 options, a key and an explanation, and the
key printed in the explanation matches the Answer Key page.

    python3 -I scripts/extract/qb_unit.py <pdf> <config-name>        # e.g. polity-unit10 (see data/qb-units.json) -> data/questions/qb-<config-name>.json

Add an entry to data/qb-units.json for every new unit PDF: the subject id and, for each chapter of the PDF (keyed by the start of its title,
e.g. "Chapter 39"), the topic its questions are filed under and the chapter's number in the practice-order index (data/polity-index.json
for Polity: Ch 92 = Panchayati Raj). The unit, subject name and the
chapter list with its question counts are read from the PDF's cover page.

Two ways to file the questions:
  * "topics": {"<chapter title prefix>": {"topic", "chapterNo"}} - every question of a cover chapter goes to one topic (Unit 10).
  * "index": true - the PDF names Laxmikanth chapters ("Chapters 3-7, 95", "Part 2 . Preamble (Chapter 5)"); each question is filed under
    the matching chapter of the Polity 360 index (data/polity-index.json: "Ch 5 . Preamble of the Constitution (LK 5)"). A part that
    covers several chapters is split by the keywords in data/polity-chapter-keywords.json; "partChapters": [["<part title text>", [LK..]]]
    pins a part to chapters by hand; a question no keyword places goes to "Ch <last>.5 . Unit N - other questions".

Layout it understands: "<n> PYQ · <source>" or "<n> ★★★" question headers, options "(A) …" (two per line allowed), an "Answer Key" page of
"1-B" pairs, then "Q<n> …" explanation blocks that start with "Correct answer: (X) …".
"""
import json, re, subprocess, sys
from pathlib import Path

FOOT = re.compile(r"^YUDDAM 2027 · .* · \d+$")
GROUP = r"Chapters? [\d,\s–\-]+?\s*(?:\([^)]*\))?\s*·|Extra Expected Set|Add-on ·"
STRUCT = re.compile(r"^(U N I T|UNIT \d+|Part (?:\d+|E\d+) ·|[AB] · (Previous|Expected)|Chapter \d+ ·|LK \d+|Concepts —|Concepts &|" + GROUP + r")|Q\d+–Q\d+\s*$")
EXP_HEAD = re.compile(r"^(" + GROUP + r"|Part (?:\d+|E\d+) ·|Concepts —)")
HEAD_Q = re.compile(r"^(\d{1,3})\s+(PYQ · .+|★{1,3}☆{0,2})\s*$")
OPT = re.compile(r"\(([A-D])\)\s")

def run(pdf):
    return subprocess.run(["pdftotext", "-raw", str(pdf), "-"], capture_output=True, text=True, check=True).stdout

def join(lines):
    out = ""
    for ln in lines:
        ln = ln.strip()
        if not ln: continue
        if not out: out = ln
        elif out.endswith("-") and ln[:1].islower(): out += ln          # "decision-" + "making"
        else: out += " " + ln
    return out

def paragraphs(lines):
    paras, cur = [], []
    for ln in lines:
        ln = ln.strip()
        if not ln: continue
        if cur and re.search(r"[.?!:”\"”)]$", cur[-1]) and re.match(r"^[A-Z0-9\"“‘'(]", ln) and not cur[-1].endswith("-"):
            paras.append(join(cur)); cur = []
        cur.append(ln)
    if cur: paras.append(join(cur))
    return "\n\n".join(paras)

LIST1 = re.compile(r"^([a-dA-D])\.\s")
LIST2 = re.compile(r"^(i{1,3}|iv|v|[1-6])\.\s")

def stem_text(lines):
    text = join(lines)
    # tables: "Match … Form Meaning a. X i. Y …" arrive row by row; rebuild List-I / List-II
    if re.search(r"\bMatch\b", lines[0] if lines else "") or any(l.strip().startswith("Codes") for l in lines):
        i1, i2, intro, cur, seen = [], [], [], None, False
        for ln in lines:
            s = ln.strip()
            if s.startswith("Codes"): break
            if LIST1.match(s) and not (cur is i2 and False):
                (i1 if not (LIST2.match(s) and not LIST1.match(s)) else i2).append(s); cur = i1; seen = True
            elif LIST2.match(s):
                i2.append(s); cur = i2; seen = True
            elif not seen: intro.append(s)
            elif cur is not None and s: cur[-1] = join([cur[-1], s])
        if i1 and i2:
            head = join(intro)
            head = re.sub(r"\s+(Form|Article|Part|Scheme|Term|Committee|Item|Body|Name|Column)\s+(Meaning|Subject|Provision|Feature|Description|Year|Content|Matter|Function).*$", "", head)
            return f"{head} List-I {' '.join(i1)} List-II {' '.join(i2)}"
    return text

def parse(text):
    m0 = re.search(r"^YUDDAM 2027 · .* · 1$", text, re.M)  # the cover's page footer: the questions start after it
    q0 = m0.start() if m0 else 0
    key_at = text.index("Answer Key —")
    exp_at = text.index("Answer Explanations")
    lines = text[q0:key_at].split("\n")
    # --- question blocks
    heads = []
    want = 1
    for i, ln in enumerate(lines):
        m = HEAD_Q.match(ln.strip())
        if m and int(m.group(1)) == want:
            heads.append((want, i, m.group(2))); want += 1
    qs = []
    part, part_for = "", {}
    group, group_for = "", {}

    def scan(tail):
        nonlocal part, group
        for j, s in enumerate(tail):
            if re.match(r"^Part (\d+|E\d+) ·", s):
                nxt = tail[j + 1] if j + 1 < len(tail) else ""
                part = s + (" " + nxt if nxt and not re.match(r"^([AB] · |\d+ |U N I T)", nxt) else "")
            elif re.match(r"^(" + GROUP + ")", s) and not s.startswith("Part "):
                group = s
    if heads:
        scan([l.strip() for l in lines[:heads[0][1]] if l.strip() and not FOOT.match(l.strip())])
    for k, (n, i, tag) in enumerate(heads):
        end = heads[k + 1][1] if k + 1 < len(heads) else len(lines)
        block = lines[i + 1:end]
        group_for[n] = group
        part_for[n] = part  # the heading that precedes this question (a heading found in this block's tail belongs to the next question)
        body = []
        for ln in block:
            s = ln.strip()
            if not s or FOOT.match(s): continue
            if STRUCT.search(s):
                break
            body.append(s)
        # a "Part …" heading may wrap onto one more line: pick it up from the raw lines after the block
        scan([l.strip() for l in block if l.strip() and not FOOT.match(l.strip())])
        idx = next((j for j, s in enumerate(body) if s.startswith("(A)")), None)
        if idx is None: qs.append({"n": n, "tag": tag, "bad": "no options"}); continue
        stem = stem_text(body[:idx])
        opts = join(body[idx:])
        pos, cut = [], 0
        for L in "ABCD":
            m = re.compile(r"\(" + L + r"\)\s").search(opts, cut)
            if not m: break
            pos.append((L, m.start(), m.end())); cut = m.end()
        if len(pos) != 4: qs.append({"n": n, "tag": tag, "stem": stem, "bad": f"options {len(pos)}"}); continue
        o = [opts[pos[x][2]:(pos[x + 1][1] if x < 3 else len(opts))].strip() for x in range(4)]
        qs.append({"n": n, "tag": tag, "stem": stem, "options": o})
    # --- part titles are assigned from the heading that precedes each question
    # --- answer key
    keys = {int(a): "ABCD".index(b) for a, b in re.findall(r"(\d+)-([A-D])\b", text[key_at:exp_at])}
    # --- explanations
    el = text[exp_at:].split("\n")
    expl, cur, want = {}, None, 1
    in_head = False
    for ln in el[1:]:
        s = ln.strip()
        if FOOT.match(s): continue
        m = re.match(r"^Q(\d+)\b(.*)$", s)
        if m and int(m.group(1)) == want:
            cur = want; expl[cur] = []; want += 1; in_head = False; continue
        if EXP_HEAD.match(s): in_head = True    # a chapter / part heading between two explanations (it may wrap)
        if in_head: continue
        if cur is not None and s: expl[cur].append(s)
    return qs, keys, expl, part_for, group_for

def cover(text):
    """Subject, unit number/name and the chapter list (title, questions, PYQs) from the cover page."""
    m = re.search(r"YUDDAM 2027 · (.+?) QB · Unit (\d+) (.+?) · \d+\n", text)  # the page footer
    subj = m.group(1)
    head, tail = text.index("\nChapter"), text.index("Order inside every Part")
    chapters, first = [], 1
    for ln in text[head:tail].split("\n"):
        r = re.match(r"^(.+?)\s+(\d+)\s+(\d+)\s*$", ln.strip())
        if r and not ln.startswith("Chapter  "):
            n = int(r.group(2))
            chapters.append((first, first + n - 1, r.group(1).strip()))
            first += n
    return subj, int(m.group(2)), m.group(3).strip(), chapters

def lk_list(title):
    """Laxmikanth chapter numbers named in "Chapters 3-7, 95" / "(Chapters 74, 76-77, 90)" / "Chapter 15 (Reforms)"; None when it names none."""
    m = re.search(r"Chapters?\s+([\d,\s–\-]+)", title)
    if not m: return None
    out = []
    for piece in re.split(r"\s*,\s*", m.group(1).strip().strip(",")):
        r = re.match(r"^(\d+)\s*[–\-]\s*(\d+)$", piece)
        if r: out += list(range(int(r.group(1)), int(r.group(2)) + 1))
        elif piece.strip().isdigit(): out.append(int(piece))
    return out or None


class Index:
    """The Polity 360 index: Laxmikanth chapter -> index chapter, and keyword placement inside a multi-chapter part."""
    def __init__(self, root):
        d = json.loads((root / "data/polity-index.json").read_text("utf8"))
        self.chapters = {c["no"]: c for c in d["chapters"]}
        self.by_lk = {int(c["lk"]): c["no"] for c in d["chapters"]}
        kw = json.loads((root / "data/polity-chapter-keywords.json").read_text("utf8"))
        self.kw = {int(k): [re.compile(p, re.I) for p in v] for k, v in kw.items()}

    def topic(self, no):
        c = self.chapters[no]
        return f"Ch {no} · {re.sub(r'\s+', ' ', c['name'])} (LK {c['lk']})"

    def unit_nos(self, unit):
        return [n for n, c in self.chapters.items() if c["unit"] == unit]

    def score(self, no, stem, options, expl):
        sc = 0
        for rx in self.kw.get(no, []):
            sc += 3 * len({m.group(0).lower() for m in rx.finditer(stem)})
            sc += len({m.group(0).lower() for m in rx.finditer(options)})
            sc += len({m.group(0).lower() for m in rx.finditer(expl)})
        return sc

    def place(self, cands, stem, options, expl):
        """The index chapter whose keywords fit best: among the candidates first, then among all chapters (a clear stem hit only);
        a part that names at most two chapters keeps its first one; otherwise None (goes to the unit's "other questions")."""
        if len(cands) == 1: return cands[0]
        best, best_sc = None, 0
        for no in cands:
            sc = self.score(no, stem, options, expl)
            if sc > best_sc: best, best_sc = no, sc
        if best is not None: return best
        for no in self.chapters:
            sc = self.score(no, stem, options, expl)
            if sc >= 3 and sc > best_sc: best, best_sc = no, sc
        if best is not None: return best
        return cands[0] if len(cands) <= 2 else None


def main():
    pdf, name = sys.argv[1], sys.argv[2]
    root = Path(__file__).resolve().parents[2]
    conf = json.loads((root / "data/qb-units.json").read_text("utf8"))[name]
    out = root / f"data/questions/qb-{name}.json"
    text = run(pdf)
    subj, unit_no, unit_name, chapters = cover(text)
    index = Index(root) if conf.get("index") else None
    CHAPTERS = []
    if not index:
        for a, b, title in chapters:
            t = next(t for k, t in conf["topics"].items() if title.startswith(k))
            CHAPTERS.append((a, b, t["topic"], title, t["chapterNo"]))
    qs, keys, expl, part_for, group_for = parse(text)
    problems = []
    rows = []
    unplaced = 0
    placed = {}
    for q in qs:
        n = q["n"]
        if q.get("bad"): problems.append((n, q["bad"])); continue
        ex = expl.get(n, [])
        first = ex[0] if ex else ""
        m = re.match(r"^Correct answer:\s*\(([A-D])\)\s*(.*)$", first)
        # the answer sentence can wrap: join until the explanation text starts is not detectable; keep it whole in the explanation
        body = [first] + ex[1:]
        letter_in_expl = m.group(1) if m else None
        if n not in keys: problems.append((n, "no key")); continue
        if letter_in_expl and "ABCD".index(letter_in_expl) != keys[n]: problems.append((n, f"key {keys[n]} vs explanation {letter_in_expl}"))
        if not ex: problems.append((n, "no explanation"))
        # explanation: drop the "Correct answer: (X) <option text>" lines (they repeat the option, possibly wrapped over two lines)
        opt_txt = q["options"][keys[n]]
        lines = ex[:]
        if lines and lines[0].startswith("Correct answer:"):
            acc = lines[0]; used = 1
            while len(re.sub(r"^Correct answer:\s*\([A-D]\)\s*", "", acc)) < len(opt_txt) - 2 and used < len(lines):
                acc += " " + lines[used]; used += 1
            lines = lines[used:]
        expl_text = paragraphs(lines)
        part = re.sub(r"\s+Q\d+–Q\d+\s*$", "", part_for.get(n, "")).strip()
        if index:
            grp = next((c for c in chapters if c[0] <= n <= c[1]), None)
            gtitle = grp[2] if grp else group_for.get(n, "")
            # candidates: the chapters the part names, else those of its cover group, else the whole unit
            lks = next((l for sub, l in conf.get("partChapters", []) if sub.lower() in part.lower()), None) or lk_list(part) or lk_list(gtitle)
            cands = [index.by_lk[l] for l in lks if l in index.by_lk] if lks else index.unit_nos(unit_no)
            no = index.place(cands, q["stem"], " ".join(q["options"]), expl_text)
            if no is None:     # no keyword places it
                unplaced += 1
                last = max(index.unit_nos(unit_no))
                topic, chapter_no = f"Ch {last}.5 · Unit {unit_no} — other questions", last + 0.5
            else:
                topic, chapter_no = index.topic(no), no
            placed[topic] = placed.get(topic, 0) + 1
            chap = (0, 0, topic, gtitle, chapter_no)
        else:
            chap = next(c for c in CHAPTERS if c[0] <= n <= c[1])
        pyq = q["tag"].startswith("PYQ")
        stars = 0 if pyq else q["tag"].count("★")
        rows.append({
            "id": f"QB-{name}-{n:03d}",
            "exam": conf["exam"],
            "subject": conf["subjectName"],
            "topic": chap[2],
            "subtopic": part or chap[3],
            "unit": conf["catalogUnit"],
            "question": q["stem"],
            "options": q["options"],
            "answerIndex": keys[n],
            "explanation": expl_text,
            "source": f"YUDDAM 2027 {subj} QB · Unit {unit_no} {unit_name} · Q{n}" + (f" · {q['tag'].replace('PYQ · ', 'PYQ ')}" if pyq else f" · expected {'★' * stars}"),
            "sourcePage": 0,
            "sourceKey": "ABCD"[keys[n]],
            "keyCheck": "official-key" if pyq else "qb-key",
            "qb": {"subject": subj, "unit": f"Unit {unit_no} · {unit_name}", "chapter": chap[2], "chapterNo": chap[4], "part": part or chap[3], "no": n, "pyq": pyq, "stars": stars},
        })
    print(f"{len(rows)} questions parsed, {len(problems)} problems" + (f", {unplaced} unplaced" if index else ""))
    for p in problems[:30]: print("  ", p)
    if index:
        for t, c in sorted(placed.items(), key=lambda kv: float(re.match(r"Ch ([\d.]+)", kv[0]).group(1))): print(f"  {c:3d}  {t}")
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n", "utf8")

if __name__ == "__main__":
    main()
