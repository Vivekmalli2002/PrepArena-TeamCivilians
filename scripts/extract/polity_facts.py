#!/usr/bin/env python3
"""Read the Indian Polity 360 revision book (text of the PDF) into single-line facts.

    python3 -I scripts/extract/polity_facts.py <book.pdf> [out.json]

The book is arranged unit -> chapter -> numbered one-line points ("1. ...", "2. ..."),
followed by an "Also asked in State PSC papers" list and tables.  Only the numbered
points are taken as flashcard facts, in the book's own order.  Tables and the
chronology blocks are skipped (they do not read as one line).
"""
import json, re, subprocess, sys

HEAD = re.compile(r"^\s*UNIT (\d+) · CHAPTER (\d+) · LK (\S+)\s+(.+?)\s*$")
FACT = re.compile(r"^ {0,2}(\d{1,3})\. (\S.*)$")
FOOT = re.compile(r"Indian Polity 360°")
META = re.compile(r"Laxmikanth pp\. ([\d–\-]+).*?(?:PYQ weight: (\d+) questions)?\s*(★+)?\s*$")
TABLE_HEADS = {"Tables", "Chronology"}
STOP_TABLE = {"Also asked in State PSC papers", "More points"}


def clean(parts):
    out = ""
    for p in parts:
        p = p.strip()
        if not p:
            continue
        out = out + p if out.endswith("-") else (out + " " + p if out else p)
    return re.sub(r"\s+", " ", out).strip()


def chunks(l):
    """(offset, text) pieces of a layout line; words 2+ spaces apart are separate cells."""
    return [(m.start(), m.group()) for m in re.finditer(r"\S+(?: \S+)*", l)]


def cell(parts):
    """Join the lines of one cell; "1. a" / "2. b" lists become "a; b", wrapped lines are re-joined."""
    items = []
    for p in parts:
        m = re.match(r"^\d+\.\s+(.*)", p)
        if m:
            items.append(m[1])
        elif items:
            items[-1] = clean([items[-1], p])
        else:
            items.append(p)
    out = "; ".join(items).strip()
    return "" if out in ("—", "-", "–") else out


class Table:
    """Collects the rows of one table / profile card / chronology as one-line facts."""

    def __init__(self):
        self.cols, self.heads, self.rows, self.kv, self.done = None, [], [], [], []

    def feed(self, l):
        ch = chunks(l)
        if not ch:
            return
        if ch[0][1] == "#":
            heads = [t for _, t in ch]
            if self.cols and heads == self.heads:
                return  # the same table continuing on the next page
            self.done += self.row_facts()
            self.cols, self.heads, self.rows = [p for p, _ in ch], heads, []
            return
        if self.cols:
            if re.fullmatch(r"\d{1,3}", ch[0][1]) and ch[0][0] <= 8:
                self.rows.append([[] for _ in self.cols])
                ch = ch[1:]
            elif not self.rows:
                return
            for p, t in ch:
                k = max(i for i, c in enumerate(self.cols) if c <= p + 3)
                self.rows[-1][k].append(t)
            return
        if len(ch) >= 2:
            self.kv.append([ch[0][1], [t for _, t in ch[1:]], ch[1][0]])
        elif self.kv and ch[0][0] >= self.kv[-1][2] - 2:
            self.kv[-1][1].append(ch[0][1])

    def row_facts(self):
        out = []
        for r in self.rows:
            c = [cell(x) for x in r]
            if len(c) < 2 or not c[1]:
                continue
            rest = [f"{self.heads[i]}: {c[i]}" if len(c) > 3 else c[i] for i in range(2, len(c)) if c[i]]
            out.append(c[1] + (" — " + "; ".join(rest) if rest else ""))
        self.rows = []
        return out

    def facts(self):
        out = self.done + self.row_facts()
        for k, v, _ in self.kv:
            val = cell(v)
            out.append(f"{k} — {val}" if re.match(r"^[\d ]*(?:[A-Z][a-z]{2} )?\d{3,4}", k) else f"{k}: {val}")
        self.cols, self.heads, self.rows, self.kv, self.done = None, [], [], [], []
        return out


def parse(text):
    chapters, cur, sec, fact = [], None, None, None
    tab, prev_blank = Table(), True

    def close_fact():
        nonlocal fact
        if fact is not None:
            t = clean(fact["parts"])
            if t:
                sec["facts"].append({"n": fact["n"], "t": t, "k": "p"})
        fact = None

    def close_table():
        for t in tab.facts():
            sec["facts"].append({"n": len(sec["facts"]) + 1, "t": t, "k": "t"})

    def new_section(title):
        nonlocal sec
        close_fact()
        close_table()
        if sec["facts"] or sec["title"]:
            sec = {"title": title, "facts": []}
            cur["sections"].append(sec)
        else:
            sec["title"] = title

    for raw in text.split("\n"):
        l = raw.replace("\x0c", "").rstrip()
        if FOOT.search(l):
            continue
        m = HEAD.match(l)
        if m:
            if cur is not None:
                close_fact()
                close_table()
            cur = {"unit": int(m[1]), "no": int(m[2]), "lk": m[3], "name": m[4], "pages": None,
                   "pyq": None, "stars": 0, "sections": []}
            chapters.append(cur)
            sec = {"title": "", "facts": []}
            cur["sections"].append(sec)
            prev_blank = False
            continue
        if cur is None:
            continue
        s = l.strip()
        if not s:
            prev_blank = True
            continue
        if cur["pages"] is None and s.startswith("Laxmikanth pp."):
            m2 = re.search(r"pp\. ([\d–\-]+)", s)
            cur["pages"] = m2[1] if m2 else None
            m3 = re.search(r"PYQ weight: (\d+)", s)
            cur["pyq"] = int(m3[1]) if m3 else None
            cur["stars"] = s.count("★")
            prev_blank = False
            continue
        ind = len(l) - len(l.lstrip())
        fm = FACT.match(l)
        if fm:
            close_fact()
            close_table()
            fact = {"n": int(fm[1]), "parts": [fm[2]]}
            prev_blank = False
            continue
        single = len(chunks(l)) == 1
        if fact is not None and ind >= 3 and single and (not prev_blank or ind <= 12):
            fact["parts"].append(s)
            prev_blank = False
            continue
        if single and ind <= 1 and prev_blank and len(s) < 90 and not s.endswith((".", ",", ";")):
            new_section(s if s not in TABLE_HEADS else "Tables" if s == "Tables" else "Chronology")
            prev_blank = False
            continue
        close_fact()
        tab.feed(l)
        prev_blank = False
    if cur is not None:
        close_fact()
        close_table()
    for c in chapters:
        c["sections"] = [x for x in c["sections"] if x["facts"]]
    return chapters


def main():
    pdf = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "data/polity-facts.json"
    text = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True, check=True).stdout
    chs = parse(text)
    units = {}
    try:  # unit titles come from the book's index (data/polity-index.json)
        units = {str(u["no"]): u["title"] for u in json.load(open("data/polity-index.json"))["units"]}
    except OSError:
        pass
    json.dump({"book": "Indian Polity 360° — APPSC Group-II Units 6–10", "units": units, "chapters": chs},
              open(out, "w"), ensure_ascii=False, separators=(",", ":"))
    n = sum(len(s["facts"]) for c in chs for s in c["sections"])
    print(len(chs), "chapters,", n, "facts ->", out)


if __name__ == "__main__":
    main()
