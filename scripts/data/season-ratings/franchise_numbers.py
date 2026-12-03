"""
Numbers by season from Basketball-Reference's franchise uniform-number pages
(numbers_fr/<FRANCHISE>.txt, transcribed as "Name: N 1959-1972"): for seasons before
1983, where the league's season pages don't list numbers. Adds to jersey_numbers.json
and jersey_alts.json (a season with two numbers for one team: both, for season_numbers.py).
"""
import glob, json, os, re, unicodedata
from collections import defaultdict
import pandas as pd
H = os.path.dirname(os.path.abspath(__file__))
norm = lambda n: "".join(c for c in unicodedata.normalize("NFD", str(n)).encode("ascii", "ignore").decode().lower() if c.isalnum())
FR = json.load(open(os.path.join(H, "franchise_codes.json")))  # season team code -> franchise page code
adv = pd.read_csv(os.path.join(H, "repo/Data/Advanced.csv"))
adv = adv[~adv.team.str.match(r"^\dTM$|^TOT$", na=False)]
rows = defaultdict(list)  # (franchise, norm name) -> [(season, team, pid)]
for r in adv.itertuples():
    f = FR.get(r.team)
    if f: rows[(f, norm(r.player))].append((r.season, r.team, r.player_id))
pages = json.load(open(os.path.join(H, "jersey_numbers.json")))
alts = json.load(open(os.path.join(H, "jersey_alts.json")))
bad = []
for f in sorted(glob.glob(os.path.join(H, "numbers_fr", "*.txt"))):
    fr = os.path.basename(f)[:-4]
    got = defaultdict(lambda: defaultdict(list))  # (pid, season, team) -> numbers
    for line in open(f):
        m = re.match(r"^(.+?):\s*(\S+)\s+(\d{4})(?:-(\d{4}))?\s*$", line.strip())
        if not m: continue
        name, num, a, b = m.groups()
        if not re.match(r"^\d+$", num): continue  # UNK: not known
        if num not in ("0", "00"): num = num.lstrip("0")  # "03" is 3
        a = int(a); b = int(b or a)
        hits = [x for x in rows.get((fr, norm(name)), []) if a <= x[0] <= b]
        if not hits: bad.append(f"{fr}: {line.strip()}"); continue
        for season, team, pid in hits:
            got[(pid, season, team)]["n"].append(num)
    for (pid, season, team), d in got.items():
        ns = list(dict.fromkeys(d["n"]))
        pages.setdefault(pid, {}).setdefault(str(season), {})[team] = ns[0]
        if len(ns) > 1: alts[f"{pid}@{season}@{team}"] = ns
json.dump(pages, open(os.path.join(H, "jersey_numbers.json"), "w"), ensure_ascii=False)
json.dump(alts, open(os.path.join(H, "jersey_alts.json"), "w"))
print("unmatched lines:", len(bad)); print("\n".join(bad[:40]))
