"""
Parses the YUDDAM 2027 "Indian & AP Economy Complete Practice Book" (11 units + a "Current Economy 2026" annex, 706 questions) from its
text into data/questions/qb-economy-unit<N>.json (one structured bank per unit, same format as the Polity and Geography units) and
checks it: every question has 4 options, a key and an explanation, the key on the unit's Answer Key page agrees with the
"Correct answer: (X) <option>" line of its explanation (letter and option text), and the unit's question and PYQ counts equal the
cover table.

    python3 -I scripts/extract/qb_eco.py <book.txt>             # writes the unit files and the data/qb-units.json entries
    python3 -I scripts/extract/qb_eco.py <book.txt> --report    # per-unit counts and parts, no files written

The book is one text laid out like the Geography book: units start at the "COMPLETE UNIT" banner; each has a cover, parts
("Part 3 · Single-Fact Drill (G2 one-liners)"), question blocks ("12 ★★★" or "30 PYQ · APPSC G1 2018"), an "Answer Key — Unit N" page and
"Answer Explanations" blocks. Filing: the unit is the chapter group, the part is the topic ("5.2 Banking Structure, Reforms and
Financial Inclusion" sorts by unit.part). The text is a copy of the PDF in which 16 hyphens are the control character \x02
("Non\x02debt"); they are read as hyphens.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from qb_unit import join, paragraphs   # noqa: E402  (the shared line-joining helpers)
from qb_geo import norm, split_units    # noqa: E402

EXPECT = {1: (79, 26), 2: (70, 19), 3: (68, 17), 4: (58, 16), 5: (80, 29), 6: (58, 16), 7: (50, 13), 8: (51, 10), 9: (53, 12), 10: (55, 14), 11: (63, 19), 12: (21, 0)}
HEAD_Q = re.compile(r"^(\d{1,3})\s+(PYQ · .+|★{1,3}☆{0,2})\s*$")
PART = re.compile(r"^(?:Q\d+–Q\d+\s+)?Part (\d+) · (.+)$")
# lines that end a question's text: page markers, part headings, the unit banner and cover lines
STOP = re.compile(r"^(Q\d+–Q\d+(\s|$)|Part \d+ ·|[AB] · (Previous|Expected)|U N I T|Unit \d+ ·|Economy 360 Ch)")
FOOT_E = re.compile(r"^YUDDAM 2027 · Economy QB · .* · \d+$")
LEFT = re.compile(r"^([a-d])\.\s+(.*)$")
RIGHT = re.compile(r"^(i{1,3}|iv)\.\s+(.*)$")
ROW = re.compile(r"^([a-d])\.\s+(.*?)\s+(i{1,3}|iv)\.\s+(.*)$")
MID = re.compile(r"^(.*?)\s+(i{1,3}|iv)\.\s+(.*)$")
ROMAN = ["i", "ii", "iii", "iv"]


def table(lines):
    """A "Match the following" table, row by row ("a. X  i. Y"). A cell can wrap, so a row can arrive as a left-only line
    ("c. AP Integrated Irrigation and Agriculture") followed by "Transformation Project iii. World Bank and ADB"."""
    left, right, last = [], [], None
    for l in lines:
        nl, nr = "abcd"[len(left)] if len(left) < 4 else None, ROMAN[len(right)] if len(right) < 4 else None
        m = ROW.match(l)
        if m and m.group(1) == nl and m.group(3) == nr:
            left.append(m.group(2)); right.append(m.group(4)); last = "R"; continue
        m = LEFT.match(l)
        if m and m.group(1) == nl:
            left.append(m.group(2)); last = "L"; continue
        m = RIGHT.match(l)
        if m and m.group(1) == nr:
            right.append(m.group(2)); last = "R"; continue
        m = MID.match(l)
        if m and m.group(2) == nr and left:
            left[-1] = join([left[-1], m.group(1)]); right.append(m.group(3)); last = "R"; continue
        if last == "L": left[-1] = join([left[-1], l])
        elif right: right[-1] = join([right[-1], l])
    return left, right


def stem_text(lines):
    """Question text; a table is rebuilt as List-I / List-II."""
    lines = [l for l in lines if not l.startswith("Codes")]
    first = next((i for i, l in enumerate(lines) if ROW.match(l) and ROW.match(l).group(1) == "a"), None)
    if first is not None and sum(1 for l in lines if LEFT.match(l)) >= 3:
        intro = lines[:first]
        if intro and len(intro[-1]) <= 40 and not re.search(r"[:?.]$", intro[-1]):
            intro = intro[:-1]                       # the table's header row ("Term Meaning")
        left, right = table(lines[first:])
        if len(left) == 4 and len(right) == 4:
            return f"{join(intro)} List-I " + " ".join(f"{'abcd'[i]}. {left[i]}" for i in range(4)) + " List-II " + " ".join(f"{ROMAN[i]}. {right[i]}" for i in range(4))
    return join(lines)


def parse_unit(text):
    lines = [l.strip() for l in text.split("\n")]
    foot = next(re.match(r"^YUDDAM 2027 · Economy QB · Unit (\d+)(?: \(Annex\))? (.+?) · 1$", l) for l in lines if re.match(r"^YUDDAM 2027 · Economy QB · Unit \d+(?: \(Annex\))? .+ · 1$", l))
    unit_no, title = int(foot.group(1)), foot.group(2).strip()
    q0 = next(i for i, l in enumerate(lines) if re.match(r"^YUDDAM 2027 · Economy QB · .* · 1$", l))
    key_at = next(i for i, l in enumerate(lines) if l.startswith("Answer Key —"))
    exp_at = next(i for i, l in enumerate(lines) if l.startswith("Answer Explanations"))
    heads, want, part_now, parts = [], 1, None, []
    for i in range(q0 + 1, key_at):
        s = lines[i]
        if FOOT_E.match(s): continue
        m = PART.match(s)
        if m:
            part_now = {"no": int(m.group(1)), "name": m.group(2).strip()}
            parts.append(part_now)
            continue
        m = HEAD_Q.match(s)
        if m and int(m.group(1)) == want:
            heads.append((want, i, m.group(2), part_now)); want += 1
    qs = []
    for k, (n, i, tag, part) in enumerate(heads):
        end = heads[k + 1][1] if k + 1 < len(heads) else key_at
        body = []
        for s in lines[i + 1:end]:
            if not s or FOOT_E.match(s): continue
            if STOP.match(s): break
            body.append(s)
        idx = next((j for j, s in enumerate(body) if s.startswith("(A)")), None)
        if idx is None: qs.append({"n": n, "tag": tag, "part": part, "bad": "no options"}); continue
        stem = stem_text(body[:idx])
        opts = join(body[idx:])
        pos, cut = [], 0
        for L in "ABCD":
            mm = re.compile(r"\(" + L + r"\)\s").search(opts, cut)
            if not mm: break
            pos.append((mm.start(), mm.end())); cut = mm.end()
        if len(pos) != 4: qs.append({"n": n, "tag": tag, "part": part, "stem": stem, "bad": f"options {len(pos)}"}); continue
        o = [opts[pos[x][1]:(pos[x + 1][0] if x < 3 else len(opts))].strip() for x in range(4)]
        qs.append({"n": n, "tag": tag, "part": part, "stem": stem, "options": o})
    keys = {int(a): "ABCD".index(b) for a, b in re.findall(r"\b(\d+)-([A-D])\b", " ".join(lines[key_at:exp_at]))}
    expl, cur, want, in_head = {}, None, 1, False
    for s in lines[exp_at + 1:]:
        if FOOT_E.match(s) or not s: continue
        m = re.match(r"^Q(\d+)\b", s)
        if m and int(m.group(1)) == want:
            cur = want; expl[cur] = []; want += 1; in_head = False; continue
        if re.match(r"^(Unit \d+ ·|Annex ·)", s): in_head = True      # "Unit 2 · ... — Part 4 · ..." (it can wrap)
        if in_head: continue
        if cur is not None: expl[cur].append(s)
    return unit_no, title, qs, keys, expl, parts


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    report = "--report" in sys.argv
    root = Path(__file__).resolve().parents[2]
    conf = json.loads((root / "data/qb-units.json").read_text("utf8"))
    units = split_units(Path(args[0]).read_text("utf8").replace("\x02", "-"))
    total, total_pyq, total_problems = 0, 0, 0
    for ut in units:
        unit_no, title, qs, keys, expl, parts = parse_unit(ut)
        name = f"economy-unit{unit_no}"
        label = f"Unit {unit_no} · {title}" + (" (Annex)" if unit_no == 12 else "")
        for p in parts:
            p["topic"] = f"{unit_no}.{p['no']} " + re.sub(r"^Single-Fact Drill(?: \(G2 one-liners\))?$", "Single-fact drill (one-liners)", p["name"])
        rows, problems = [], []
        for q in qs:
            n = q["n"]
            if q.get("bad"): problems.append((n, q["bad"])); continue
            ex = expl.get(n, [])
            if n not in keys: problems.append((n, "no key")); continue
            if not ex: problems.append((n, "no explanation")); continue
            opt_txt = q["options"][keys[n]]
            m = re.match(r"^Correct answer:\s*\(([A-D])\)\s*(.*)$", ex[0])
            if not m: problems.append((n, "no 'Correct answer' line")); continue
            if "ABCD".index(m.group(1)) != keys[n]: problems.append((n, f"key {'ABCD'[keys[n]]} vs explanation {m.group(1)}"))
            acc, used, target = m.group(2), 1, norm(opt_txt)
            while norm(acc) != target and used < len(ex):        # the answer line can wrap onto the next line
                nxt = norm(ex[used])
                if nxt and target.startswith(norm(acc) + nxt) or (nxt and target.startswith(norm(acc)) and (norm(acc) + nxt).startswith(target)):
                    acc += " " + ex[used]; used += 1
                else: break
            if norm(acc) != target: problems.append((n, f"answer text differs: [{acc[:50]}] vs [{opt_txt[:50]}]"))
            expl_text = paragraphs(ex[used:])
            if not expl_text.strip(): problems.append((n, "empty explanation"))
            part = q["part"]
            pyq = q["tag"].startswith("PYQ")
            stars = 0 if pyq else q["tag"].count("★")
            # APPSC published keys for the G1 papers; the G2 Mains 2025 keys are the book's standard keys
            official = pyq and "G2 Mains 2025" not in q["tag"]
            rows.append({
                "id": f"QB-{name}-{n:03d}",
                "exam": ["group2", "group1"],
                "subject": "Economy",
                "topic": part["topic"],
                "subtopic": part["name"],
                "unit": None,
                "question": q["stem"],
                "options": q["options"],
                "answerIndex": keys[n],
                "explanation": expl_text,
                "source": f"YUDDAM 2027 Economy QB · Unit {unit_no} {title} · Q{n}" + (f" · {q['tag'].replace('PYQ · ', 'PYQ ')}" if pyq else f" · expected {'★' * stars}"),
                "sourcePage": 0,
                "sourceKey": "ABCD"[keys[n]],
                "keyCheck": "official-key" if official else "qb-key",
                "qb": {"subject": "Economy", "unit": label, "chapter": part["topic"], "chapterNo": part["no"], "part": part["name"], "no": n, "pyq": pyq, "stars": stars},
            })
        want_q, want_pyq = EXPECT[unit_no]
        pyq_n = sum(1 for r in rows if r["qb"]["pyq"])
        if len(qs) != want_q: problems.append((0, f"{len(qs)} question headers found, cover says {want_q}"))
        if len(keys) != want_q: problems.append((0, f"{len(keys)} answer-key entries, cover says {want_q}"))
        if pyq_n != want_pyq: problems.append((0, f"{pyq_n} PYQs, cover says {want_pyq}"))
        print(f"Unit {unit_no:>2} {title}: {len(rows)}/{want_q} questions, {pyq_n}/{want_pyq} PYQs, {len(problems)} problems")
        for p in sorted(problems, key=lambda x: x[0])[:25]: print("     ", p)
        counts = {}
        for r in rows: counts[r["topic"]] = counts.get(r["topic"], 0) + 1
        if report:
            for t, c in counts.items(): print(f"        {c:3d}  {t}")
        total += len(rows); total_pyq += pyq_n; total_problems += len(problems)
        if not report:
            (root / f"data/questions/qb-{name}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n", "utf8")
            conf[name] = {"subjectId": "economy", "subjectName": "Economy", "catalogUnit": None, "exam": ["group2", "group1"]}
    print(f"TOTAL {total} questions, {total_pyq} PYQs, {total_problems} problems")
    if not report:
        (root / "data/qb-units.json").write_text(json.dumps(conf, ensure_ascii=False, indent=1) + "\n", "utf8")


if __name__ == "__main__":
    main()
