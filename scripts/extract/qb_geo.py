"""
Parses the YUDDAM 2027 "Geography Complete Practice Book" (11 units + a "Places in the News" annex, 817 questions) from its text
into data/questions/qb-geography-unit<N>.json (one structured bank per unit, same format as the Polity units) and checks it: every
question has 4 options, a key and an explanation, the key on the unit's Answer Key page agrees with the "Correct answer: (X) <option>" line
of its explanation (letter and option text), and the unit's question and PYQ counts equal the cover table.

    python3 -I scripts/extract/qb_geo.py <book.txt> [--dry]      # text of the PDF (pdftotext -raw/-layout, or the text pasted out of it)
    python3 -I scripts/extract/qb_geo.py <book.txt> --report     # per-unit counts and parts, no files written

The book is one text: units start at the "COMPLETE UNIT" banner; each unit has a cover (with a "Chapter / Qs / PYQs" table), parts
("Part 3 · Humidity, Clouds, ..."), question blocks ("12 ★★★" or "30 PYQ · APPSC G1 2018 · Q111"), an "Answer Key — Unit N" page and
"Answer Explanations" blocks ("Q12", "Correct answer: (B) ...", then the explanation).
Filing: the unit is the chapter group, the part is the topic ("3.2 Pressure Belts and Winds" sorts by unit.part); the one-liner drills at
the end of a unit are numbered after its last part.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from qb_unit import join, paragraphs, FOOT   # noqa: E402  (the shared line-joining helpers)

EXPECT = {1: (57, 6), 2: (84, 19), 3: (72, 15), 4: (46, 6), 5: (80, 18), 6: (90, 39), 7: (98, 16), 8: (101, 24), 9: (59, 13), 10: (66, 29), 11: (47, 3), 12: (17, 0)}
HEAD_Q = re.compile(r"^(\d{1,3})\s+(PYQ · .+|★{1,3}☆{0,2})\s*$")
PART = re.compile(r"^(?:Q\d+–Q\d+\s+)?Part (\d+) · (.+)$")
SUBUNIT = re.compile(r"^Unit \d+([A-C]) ·")
DRILL = re.compile(r"^Unit \d+ · Extra Single-Fact Drill")
# lines that end a question's text: page markers, part / sub-unit headings, the unit banner
STOP = re.compile(r"^(Q\d+–Q\d+(\s|$)|Part \d+ ·|[AB] · (Previous|Expected)|U N I T|Unit \d+[A-C]? ·|Unit \d+ Drill|Ramana Raju|G2 one-liner pattern|Revision Book Annex)")
ROW = re.compile(r"^([a-d])\.\s+(.*?)\s+(i{1,3}|iv)\.\s+(.*)$")
FOOT_G = re.compile(r"^YUDDAM 2027 · Geography QB · .* · \d+$")


def norm(s):
    return re.sub(r"[\W_]+", "", s).lower()


def stem_text(lines):
    """Question text; a "Match the following" table (rows "a. X  i. Y") is rebuilt as List-I / List-II."""
    lines = [l for l in lines if not l.startswith("Codes")]
    rows = [(i, ROW.match(l)) for i, l in enumerate(lines)]
    rows = [(i, m) for i, m in rows if m]
    if len(rows) >= 3:
        first = rows[0][0]
        intro = lines[:first]
        if intro and len(intro[-1]) <= 40 and not re.search(r"[:?.]$", intro[-1]):
            intro = intro[:-1]                       # the table's header row ("Term Meaning")
        left, right = [], []
        for l in lines[first:]:
            m = ROW.match(l)
            if m:
                left.append(f"{m.group(1)}. {m.group(2)}")
                right.append(f"{m.group(3)}. {m.group(4)}")
            elif right:
                right[-1] = join([right[-1], l])    # a wrapped cell
        return f"{join(intro)} List-I {' '.join(left)} List-II {' '.join(right)}"
    return join(lines)


def split_units(text):
    lines = text.split("\n")
    at = [i for i, l in enumerate(lines) if l.startswith("COMPLETE UNIT")]
    out = []
    for k, i in enumerate(at):
        start = i - 1                                # the "L A S T M I N U T E I A S ..." banner line before it
        end = (at[k + 1] - 1) if k + 1 < len(at) else len(lines)
        out.append("\n".join(lines[start:end]))
    return out


def parse_unit(text):
    lines = [l.strip() for l in text.split("\n")]
    foot = next(re.match(r"^YUDDAM 2027 · Geography QB · Unit (\d+)(?: \(Annex\))? (.+?) · 1$", l) for l in lines if re.match(r"^YUDDAM 2027 · Geography QB · Unit \d+(?: \(Annex\))? .+ · 1$", l))
    unit_no, title = int(foot.group(1)), foot.group(2).strip()
    q0 = next(i for i, l in enumerate(lines) if re.match(r"^YUDDAM 2027 · Geography QB · .* · 1$", l))
    key_at = next(i for i, l in enumerate(lines) if l.startswith("Answer Key —"))
    exp_at = next(i for i, l in enumerate(lines) if l.startswith("Answer Explanations"))
    # ---- question blocks, with the part current at each question
    heads, want = [], 1
    part_now, parts, sub = None, [], ""
    drill_extra = None
    for i in range(q0 + 1, key_at):
        s = lines[i]
        if FOOT_G.match(s): continue
        m = SUBUNIT.match(s)
        if m: sub = m.group(1)
        m = PART.match(s)
        if m:
            name = m.group(2).strip()
            part_now = {"no": int(m.group(1)), "name": name, "sub": sub}
            parts.append(part_now)
            continue
        if DRILL.match(s) and not drill_extra:
            drill_extra = {"no": None, "name": "Extra single-fact drill (one-liners)", "sub": ""}
            parts.append(drill_extra); part_now = drill_extra
            continue
        m = HEAD_Q.match(s)
        if m and int(m.group(1)) == want:
            heads.append((want, i, m.group(2), part_now)); want += 1
    qs = []
    for k, (n, i, tag, part) in enumerate(heads):
        end = heads[k + 1][1] if k + 1 < len(heads) else key_at
        body = []
        for s in lines[i + 1:end]:
            if not s or FOOT_G.match(s): continue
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
    # ---- answer key
    keys = {int(a): "ABCD".index(b) for a, b in re.findall(r"\b(\d+)-([A-D])\b", " ".join(lines[key_at:exp_at]))}
    # ---- explanations: "Q<n>" ["PYQ ..."], then "Correct answer: (X) <option>", then the text; part headings sit between blocks
    expl, cur, want, in_head = {}, None, 1, False
    for s in lines[exp_at + 1:]:
        if FOOT_G.match(s) or not s: continue
        m = re.match(r"^Q(\d+)\b", s)
        if m and int(m.group(1)) == want:
            cur = want; expl[cur] = []; want += 1; in_head = False; continue
        if re.match(r"^(Unit \d+[A-C]? ·|Annex ·)", s): in_head = True    # "Unit 2B · ... — Part 4 · ..." (it can wrap)
        if in_head: continue
        if cur is not None: expl[cur].append(s)
    return unit_no, title, qs, keys, expl, parts


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    report = "--report" in sys.argv
    root = Path(__file__).resolve().parents[2]
    conf = json.loads((root / "data/qb-units.json").read_text("utf8"))
    text = Path(args[0]).read_text("utf8")
    units = split_units(text)
    total, total_pyq, total_problems = 0, 0, 0
    for ut in units:
        unit_no, title, qs, keys, expl, parts = parse_unit(ut)
        name = f"geography-unit{unit_no}"
        label = f"Unit {unit_no} · {title}" + (" (Annex)" if unit_no == 12 else "")
        # part numbers: the extra drill follows the last numbered part
        last = max(p["no"] for p in parts if p["no"])
        for p in parts:
            if p["no"] is None: p["no"] = last + 1
        drills = [p for p in parts if p["name"].startswith("Single-Fact Drill")]
        lettered = len(drills) > 1 and any(p["sub"] for p in drills)    # Unit 6 has a drill after 6A and another after 6B
        for p in parts:
            p["topic"] = f"{unit_no}.{p['no']} " + re.sub(r"^Single-Fact Drill(?: \(G2 one-liners\))?$", "Single-fact drill (one-liners)", p["name"])
            if lettered and p["name"].startswith("Single-Fact Drill"): p["topic"] += f" · {unit_no}{p['sub']}"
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
            rows.append({
                "id": f"QB-{name}-{n:03d}",
                "exam": ["group2", "group1"],
                "subject": "Geography",
                "topic": part["topic"],
                "subtopic": part["name"],
                "unit": None,
                "question": q["stem"],
                "options": q["options"],
                "answerIndex": keys[n],
                "explanation": expl_text,
                "source": f"YUDDAM 2027 Geography QB · Unit {unit_no} {title} · Q{n}" + (f" · {q['tag'].replace('PYQ · ', 'PYQ ')}" if pyq else f" · expected {'★' * stars}"),
                "sourcePage": 0,
                "sourceKey": "ABCD"[keys[n]],
                "keyCheck": "official-key" if pyq else "qb-key",
                "qb": {"subject": "Geography", "unit": label, "chapter": part["topic"], "chapterNo": part["no"], "part": part["name"], "no": n, "pyq": pyq, "stars": stars},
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
            conf[name] = {"subjectId": "geography", "subjectName": "Geography", "catalogUnit": None, "exam": ["group2", "group1"]}
    print(f"TOTAL {total} questions, {total_pyq} PYQs, {total_problems} problems")
    if not report:
        (root / "data/qb-units.json").write_text(json.dumps(conf, ensure_ascii=False, indent=1) + "\n", "utf8")


if __name__ == "__main__":
    main()
