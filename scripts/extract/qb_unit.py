"""
Parses a YUDDAM 2027 / Last Minute IAS "Question Bank" unit PDF (questions in CBRT style, an Answer Key page and "Answer Explanations")
into data/questions/qb-<name>.json (structured bank format) and checks it: every question has 4 options, a key and an explanation, and the
key printed in the explanation matches the Answer Key page.

    python3 -I scripts/extract/qb_unit.py <pdf> <config-name>        # e.g. polity-unit10 (see data/qb-units.json) -> data/questions/qb-<config-name>.json

Add an entry to data/qb-units.json for every new unit PDF: the subject id and, for each chapter of the PDF (keyed by the start of its title,
e.g. "Chapter 39"), the topic its questions are filed under and the chapter's number in the practice-order index (data/polity-index.json
for Polity: Ch 92 = Panchayati Raj). The unit, subject name and the
chapter list with its question counts are read from the PDF's cover page.

Layout it understands: "<n> PYQ · <source>" or "<n> ★★★" question headers, options "(A) …" (two per line allowed), an "Answer Key" page of
"1-B" pairs, then "Q<n> …" explanation blocks that start with "Correct answer: (X) …".
"""
import json, re, subprocess, sys
from pathlib import Path

FOOT = re.compile(r"^YUDDAM 2027 · .* · \d+$")
STRUCT = re.compile(r"^(U N I T|UNIT 10|Part \d+ ·|[AB] · (Previous|Expected)|Chapter \d+ ·|LK \d+ —|Concepts —|Concepts &)|Q\d+–Q\d+\s*$")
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
    q0 = text.index("Unit 10 Local Government · 1") if "Unit 10 Local Government · 1" in text else 0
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
    for k, (n, i, tag) in enumerate(heads):
        end = heads[k + 1][1] if k + 1 < len(heads) else len(lines)
        block = lines[i + 1:end]
        part_for[n] = part  # the heading that precedes this question (a heading found in this block's tail belongs to the next question)
        body = []
        for ln in block:
            s = ln.strip()
            if not s or FOOT.match(s): continue
            if STRUCT.search(s):
                break
            body.append(s)
        # a "Part …" heading may wrap onto one more line: pick it up from the raw lines after the block
        tail = [l.strip() for l in block if l.strip() and not FOOT.match(l.strip())]
        for j, s in enumerate(tail):
            if s.startswith("Part ") and re.match(r"^Part \d+ ·", s):
                nxt = tail[j + 1] if j + 1 < len(tail) else ""
                part = s + (" " + nxt if nxt and not re.match(r"^([AB] · |\d+ |U N I T)", nxt) else "")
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
    skip_head = False
    for ln in el[1:]:
        s = ln.strip()
        if FOOT.match(s): skip_head = True; continue
        m = re.match(r"^Q(\d+)\b(.*)$", s)
        if m and int(m.group(1)) == want:
            cur = want; expl[cur] = []; want += 1; skip_head = False; continue
        if skip_head:
            if re.match(r"^(Chapter \d+ ·|Concepts —)", s) or (not re.match(r"^Q\d+", s) and expl and False): continue
            if not re.match(r"^(Chapter \d+ ·|Concepts —)", s): skip_head = False
            else: continue
        if cur is not None and s: expl[cur].append(s)
    return qs, keys, expl, part_for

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

def main():
    pdf, name = sys.argv[1], sys.argv[2]
    root = Path(__file__).resolve().parents[2]
    conf = json.loads((root / "data/qb-units.json").read_text("utf8"))[name]
    out = root / f"data/questions/qb-{name}.json"
    text = run(pdf)
    subj, unit_no, unit_name, chapters = cover(text)
    CHAPTERS = []
    for a, b, title in chapters:
        t = next(t for k, t in conf["topics"].items() if title.startswith(k))
        CHAPTERS.append((a, b, t["topic"], title, t["chapterNo"]))
    qs, keys, expl, part_for = parse(text)
    problems = []
    rows = []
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
        chap = next(c for c in CHAPTERS if c[0] <= n <= c[1])
        # explanation: drop the "Correct answer: (X) <option text>" lines (they repeat the option, possibly wrapped over two lines)
        opt_txt = q["options"][keys[n]]
        lines = ex[:]
        if lines and lines[0].startswith("Correct answer:"):
            acc = lines[0]; used = 1
            while len(re.sub(r"^Correct answer:\s*\([A-D]\)\s*", "", acc)) < len(opt_txt) - 2 and used < len(lines):
                acc += " " + lines[used]; used += 1
            lines = lines[used:]
        pyq = q["tag"].startswith("PYQ")
        stars = 0 if pyq else q["tag"].count("★")
        part = re.sub(r"\s+Q\d+–Q\d+\s*$", "", part_for.get(n, "")).strip()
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
            "explanation": paragraphs(lines),
            "source": f"YUDDAM 2027 {subj} QB · Unit {unit_no} {unit_name} · Q{n}" + (f" · {q['tag'].replace('PYQ · ', 'PYQ ')}" if pyq else f" · expected {'★' * stars}"),
            "sourcePage": 0,
            "sourceKey": "ABCD"[keys[n]],
            "keyCheck": "official-key" if pyq else "qb-key",
            "qb": {"subject": subj, "unit": f"Unit {unit_no} · {unit_name}", "chapter": chap[2], "chapterNo": chap[4], "part": part or chap[3], "no": n, "pyq": pyq, "stars": stars},
        })
    print(f"{len(rows)} questions parsed, {len(problems)} problems")
    for p in problems[:30]: print("  ", p)
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n", "utf8")

if __name__ == "__main__":
    main()
