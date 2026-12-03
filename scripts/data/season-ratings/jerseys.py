"""
Jersey numbers by season, from Basketball-Reference's uniform-number pages
(numbers/<LG>_<season>.txt, transcribed as "N: Name (TEAM); Name (TM1-TM2); ...").

Matches every line to that season's player and team (Advanced.csv rows), then writes
jersey_numbers.json: { "bbrefId": { "season": { "TEAM": number } } } and reports lines
it couldn't match.

  python3 jerseys.py          # all files
  python3 jerseys.py NBA_2026 # one file, with every unmatched line
"""
import glob, json, os, re, sys, unicodedata
from collections import defaultdict
import pandas as pd

H = os.path.dirname(os.path.abspath(__file__))
norm = lambda n: "".join(c for c in unicodedata.normalize("NFD", str(n)).encode("ascii", "ignore").decode().lower() if c.isalnum())

adv = pd.read_csv(os.path.join(H, "repo/Data/Advanced.csv"))
adv = adv[~adv.team.str.match(r"^\dTM$|^TOT$", na=False)]
by_season = defaultdict(lambda: defaultdict(list))  # (lg, season) -> norm name -> [(pid, team)]
for r in adv.itertuples():
    by_season[(r.lg, r.season)][norm(r.player)].append((r.player_id, r.team))
# Surname-only and suffix-free keys, for names the page spells differently.
def keys(name):
    n = norm(name)
    yield n
    yield norm(re.sub(r"\b(jr|sr|ii|iii|iv)\.?$", "", name.strip(), flags=re.I))

out = json.load(open(os.path.join(H, "jersey_numbers.json"))) if os.path.exists(os.path.join(H, "jersey_numbers.json")) else {}
only = sys.argv[1] if len(sys.argv) > 1 else None
ALTS = os.path.join(H, "jersey_alts.json")
alts = json.load(open(ALTS)) if os.path.exists(ALTS) else {}
files = sorted(glob.glob(os.path.join(H, "numbers", "*.txt")))
total_bad = 0
for f in files:
    tag = os.path.basename(f)[:-4]
    if only and tag.split("-")[0] != only: continue
    lg, season = tag.split("-")[0].split("_"); season = int(season)
    players = by_season[(lg, season)]
    # also the other league that season (ABA/NBA pages can list the same people)
    seen, bad = 0, []
    for line in open(f):
        line = line.strip()
        if not line or line.startswith("#"): continue
        # Two forms: "N: Name (TEAM); Name (TEAM)" (a whole page) or "Name (TEAM): N" (asked about one player).
        one = re.match(r"^(.+?\([A-Z0-9-]+\)):\s*(\S+)$", line)
        if one:
            num, rest = one.group(2), one.group(1)
            alt = num.split("/") if "/" in num else None  # two numbers that season for one team
            if alt: num = alt[0]
            if not re.match(r"^\d+$|^00$", num): bad.append(f"{rest}: {num}"); continue
        else:
            alt = None
            num, rest = line.split(":", 1)
        num = num.strip()
        for item in rest.split(";"):
            item = item.strip()
            if not item: continue
            m = re.match(r"(.+?)\s*\(([A-Z0-9-]+)\)$", item)
            if not m: bad.append(f"{num}: {item} (no team)"); continue
            name, teams = m.group(1), m.group(2).split("-")
            cands = []
            for k in keys(name):
                cands = players.get(k, [])
                if cands: break
            pids = {p for p, t in cands if t in teams} or {p for p, _ in cands}
            if len(pids) != 1:
                bad.append(f"{num}: {item}" + (" (ambiguous)" if pids else ""))
                continue
            pid = pids.pop()
            for t in teams:
                out.setdefault(pid, {}).setdefault(str(season), {})[t] = num
                if alt: alts.setdefault(f"{pid}@{season}@{t}", alt)
            seen += 1
    total_bad += len(bad)
    print(f"{tag}: {seen} matched, {len(bad)} not")
    if only or len(bad) <= 8:
        for b in bad: print("   ", b)
json.dump(out, open(os.path.join(H, "jersey_numbers.json"), "w"), ensure_ascii=False)
json.dump(alts, open(ALTS, "w"))
print("unmatched in all:", total_bad)
