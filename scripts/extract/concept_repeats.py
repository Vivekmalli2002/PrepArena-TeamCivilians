"""
Finds questions that test the same fact in different words (same question asked again and again across books and mock tests) and hides all
but the best one of each group, so the practice time goes to new material.

    python3 -I scripts/extract/concept_repeats.py [subject ...] [--threshold 0.5] [--apply]

Reads the built bank (public/data/q/<subject>/*.json), describes each question by its stem plus the text of its correct answer (TF-IDF,
cosine similarity) and groups questions whose similarity reaches the threshold. In each group the keeper is the question with the most
authoritative source (question-bank units, then our own APPSC-pattern questions, then Shyam Group-2 mocks, then the rest) and the fullest
explanation. With --apply the others are written to data/repeats.json (id -> keeper id); scripts/prepare-content.mjs then hides them as
"duplicate" (they stay in the topic file, so old results still open). Without --apply it only reports.
Re-run: `node scripts/prepare-content.mjs`, this script, `node scripts/prepare-content.mjs`.
"""
import collections, json, re, sys
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

root = Path(__file__).resolve().parents[2]
GS = ["polity", "history", "geography", "economy", "scitech", "society", "current", "mental", "env"]

def priority(q):
    s = q.get("source", "")
    if s.startswith("YUDDAM"): return 1000
    if "APPSC pattern" in s or s.startswith("Team Civilians"): return 600
    if s.startswith("Shyam"): return 400
    if s.startswith("TSPSC"): return 300
    return 100

def load(subject):
    out = []
    for f in sorted((root / "public/data/q" / subject).glob("*.json")):
        out += [q for q in json.loads(f.read_text("utf8")) if not q.get("status")]
    return out

def groups(qs, th):
    docs = [q["question"] + " " + q["options"][q["answerIndex"]] for q in qs]
    X = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", sublinear_tf=True).fit_transform(docs).tocsr()
    p = list(range(len(qs)))
    def find(x):
        while p[x] != x: p[x] = p[p[x]]; x = p[x]
        return x
    n_pairs = 0
    for a in range(0, len(qs), 400):
        S = (X[a:a + 400] @ X.T).toarray()
        for r in range(S.shape[0]):
            i = a + r
            for j in np.where(S[r] >= th)[0]:
                if j <= i: continue
                # two questions of the same book unit are never merged (the book already tests each point once)
                if qs[i].get("source", "").startswith("YUDDAM") and qs[j].get("source", "").startswith("YUDDAM"): continue
                p[find(i)] = find(j); n_pairs += 1
    cl = collections.defaultdict(list)
    for i in range(len(qs)): cl[find(i)].append(i)
    return [v for v in cl.values() if len(v) > 1], n_pairs

def main():
    args = sys.argv[1:]
    th = float(args[args.index("--threshold") + 1]) if "--threshold" in args else 0.5
    subjects = [a for a in args if a in GS] or GS
    apply = "--apply" in args
    repeats = json.loads((root / "data/repeats.json").read_text("utf8")) if (root / "data/repeats.json").exists() else {}
    for s in subjects:
        qs = load(s)
        gl, n_pairs = groups(qs, th)
        hide = {}
        for g in gl:
            best = max(g, key=lambda i: (priority(qs[i]), min(len(qs[i].get("explanation") or ""), 400)))
            for i in g:
                if i != best: hide[str(qs[i]["id"])] = qs[best]["id"]
        print(f"{s:10s} {len(qs):6d} questions · {len(gl):4d} repeat groups · {len(hide):4d} would be hidden ({100 * len(hide) / max(1, len(qs)):.1f}%)")
        if apply:
            for k in [k for k in repeats if k in {str(q['id']) for q in qs}]: del repeats[k]
            repeats.update(hide)
    if apply:
        (root / "data/repeats.json").write_text(json.dumps(repeats, indent=0, sort_keys=True) + "\n", "utf8")
        print(f"wrote data/repeats.json ({len(repeats)} hidden)")

if __name__ == "__main__":
    main()
