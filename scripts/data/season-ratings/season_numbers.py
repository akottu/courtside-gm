"""
A jersey number for every version (versions.json): the number he wore that season
for that team.

Sources, best first:
  1. jersey_numbers.json (jerseys.py): Basketball-Reference's season uniform-number
     pages, transcribed: exact by season and team.
  2. jg_numbers.json: every number each player wore and for which franchises (no seasons),
     from the Jersey Grid game's data (github.com/caidendowney/caidendowney.github.io,
     itself from NBA.com). When he wore one number for that franchise, that's the season's.

Writes season_numbers.json { "bbrefId@season": number } and ambiguous.json: the
versions (rotation seasons first) where he wore two or more numbers for that franchise
and no season page has settled it yet, with the seasons to read.
"""
import json, os, re, sys, unicodedata
from collections import defaultdict

H = os.path.dirname(os.path.abspath(__file__))
V = json.load(open(os.path.join(H, "versions.json")))
pages = json.load(open(os.path.join(H, "jersey_numbers.json"))) if os.path.exists(os.path.join(H, "jersey_numbers.json")) else {}
jg = json.load(open(os.path.join(H, "jg_numbers.json")))
norm = lambda n: "".join(c for c in unicodedata.normalize("NFD", str(n)).encode("ascii", "ignore").decode().lower() if c.isalnum())

FRANCHISE = {
    **dict.fromkeys(["ATL", "STL", "MLH", "TRI"], "hawks"), "WAT": "hawks",
    **dict.fromkeys(["BAL", "CAP", "WSB", "WAS", "CHP", "CHZ", "BLB"], "wizards"), "AND": "andersonwizards",
    "BOS": "celtics", **dict.fromkeys(["BRK", "NJN", "NYN", "NYA", "NJA"], "nets"),
    **dict.fromkeys(["BUF", "SDC", "LAC"], "clippers"), **dict.fromkeys(["CHA", "CHH", "CHO"], "hornets"),
    **dict.fromkeys(["NOH", "NOK", "NOP"], "pelicans"), "CHI": "bulls", "CHS": "stags",
    **dict.fromkeys(["CIN", "ROC", "KCO", "KCK", "SAC"], "kings"), "CLE": "cavaliers", "CLR": "rebels",
    "DAL": "mavericks", **dict.fromkeys(["DEN", "DNA", "DNR", "DNN"], "nuggets"),
    **dict.fromkeys(["DET", "FTW"], "pistons"), "DTF": "falcons", **dict.fromkeys(["GSW", "PHW", "SFW"], "warriors"),
    **dict.fromkeys(["HOU", "SDR"], "rockets"), **dict.fromkeys(["IND", "INA"], "pacers"), "INO": "olympians",
    "INJ": "jets", **dict.fromkeys(["LAL", "MNL"], "lakers"), **dict.fromkeys(["MEM", "VAN"], "grizzlies"),
    "MIA": "heat", "MIL": "bucks", "MIN": "timberwolves", **dict.fromkeys(["NOJ", "UTA"], "jazz"), "NYK": "knicks",
    **dict.fromkeys(["OKC", "SEA"], "thunder"), "ORL": "magic", **dict.fromkeys(["PHI", "SYR"], "sixers"),
    "PHO": "suns", "POR": "blazers", **dict.fromkeys(["SAS", "SAA", "DLC", "TEX"], "spurs"), "SHE": "skins",
    "STB": "bombers", "TOR": "raptors", "WSC": "capitols", "TRH": "huskies", "PRO": "steamrollers", "PIT": "ironmen",
    "ANA": "amigos", "CAR": "cougars", **dict.fromkeys(["FLO", "MMF"], "floridians"), "HSM": "mavericks",
    "KEN": "colonels", **dict.fromkeys(["LAS", "UTS"], "stars"), "MMP": "pros", "MMS": "sounds", "MMT": "tams",
    "MNM": "muskies", **dict.fromkeys(["MNP", "PTP"], "pipers"), "PTC": "condors", "NOB": "buccaneers", "OAK": "oaks",
    "SDA": "conquistadors", "SSL": "louis", "VIR": "squires", "WSA": "capitols",
}
SAILS = {"sails": "conquistadors"}
def jg_key(team):
    k = team.strip().split()[-1].lower() if team.strip() else ""
    return SAILS.get(k, k)

jg_by = {norm(n): {num: {jg_key(t) for t in teams.split(",") if t.strip()} for num, teams in d.items()} for n, d in jg.items()}
names = {pid: p["name"] for pid, p in V["persons"].items()}
# Basketball-Reference names for the lookup (players.json can spell them differently).
import pandas as pd
adv = pd.read_csv(os.path.join(H, "repo/Data/Advanced.csv"))
bb_name = dict(zip(adv.player_id, adv.player))

ALTS = os.path.join(H, "jersey_alts.json")
alts = json.load(open(ALTS)) if os.path.exists(ALTS) else {}
# Numbers he's known to have worn (season pages and Jersey Grid), to settle a season the
# page lists him under two numbers (2019-20: many wore 8 or 24 for Kobe for a game or two).
worn = defaultdict(lambda: defaultdict(int))
for pid, seasons in pages.items():
    for s_, teams in seasons.items():
        for t, n in teams.items(): worn[pid][n] += 1
def settle(pid, season, team, n):
    a = alts.get(f"{pid}@{season}@{team}")
    if not a: return n
    return max(a, key=lambda x: (worn[pid][x] - (1 if x == n else 0), -a.index(x)))

out, amb, missing = {}, [], []
src = defaultdict(int)
for v in V["versions"]:
    key = f"{v['p']}@{v['s']}"
    seas = pages.get(v["p"], {}).get(str(v["s"]))
    if seas:
        n = seas.get(v["abbr"]) or (seas[v["abbr"]] if v["abbr"] in seas else None)
        if n is None and len(set(seas.values())) == 1: n = next(iter(seas.values()))
        if n is not None:
            out[key] = settle(v["p"], v["s"], v["abbr"], n); src["season page"] += 1; continue
    fr = FRANCHISE.get(v["abbr"])
    nums = jg_by.get(norm(bb_name.get(v["p"], names[v["p"]]))) or jg_by.get(norm(names[v["p"]])) or {}
    fits = sorted({num for num, ks in nums.items() if fr in ks})
    if len(fits) == 1:
        out[key] = fits[0]; src["one number for the franchise"] += 1
    elif len(fits) > 1:
        amb.append({"key": key, "name": names[v["p"]], "season": v["s"], "lg": v["lg"], "team": v["abbr"], "numbers": fits, "rot": v["rot"]})
    elif len(nums) == 1:
        out[key] = next(iter(nums)); src["his only number"] += 1
    else:
        missing.append({"key": key, "name": names[v["p"]], "season": v["s"], "lg": v["lg"], "team": v["abbr"], "numbers": sorted(nums), "rot": v["rot"]})

# What's left: a season page the transcription missed (by hand), then the number he wore
# most across his known seasons among the ones he wore for that franchise.
HAND = {"demineg01@2026": "8"}
out.update(HAND)
for x in amb:
    if x["key"] in out: continue
    pid = x["key"].split("@")[0]
    out[x["key"]] = max(x["numbers"], key=lambda n: (worn[pid][n], -x["numbers"].index(n)))
    src["most worn of his numbers there"] += 1
json.dump(out, open(os.path.join(H, "season_numbers.json"), "w"))
json.dump({"ambiguous": amb, "missing": missing}, open(os.path.join(H, "ambiguous.json"), "w"), ensure_ascii=False, indent=0)
print(dict(src))
print("ambiguous:", len(amb), "(rotation", sum(a["rot"] for a in amb), ")  missing:", len(missing), "(rotation", sum(m["rot"] for m in missing), ")")
seasons = defaultdict(int)
for a in amb + missing:
    if a["rot"]: seasons[f"{a['lg']}_{a['season']}"] += 1
print("season pages that would settle the rotation ones:", len(seasons))
print(sorted(seasons.items(), key=lambda kv: -kv[1])[:30])
