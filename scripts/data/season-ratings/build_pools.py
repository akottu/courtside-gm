"""
Builds every pool from player versions (versions.json, season_numbers.json) by its rule.

Each pool is a set of season versions; a draft deals one version per player. The rules:
  * prime: a player's best seasons, within PRIME_GAP of his best, at most a few.
  * Rule pools pick players and seasons from the data (teams, decades, awards, positions,
    numbers, the draft, careers).
  * Hand-picked pools take their members from hand_pools.py (each list with its source)
    and each one's prime seasons; film pools take each player's season of the film's year,
    plus the film's characters.
  * The rappers pool (celebrities, not NBA players) is left as it is.

  python3 build_pools.py /path/to/courtside-gm      (then npx tsx scripts/data/build-pool-data.ts)
"""
import json, os, re, sys, glob
from collections import defaultdict

H = os.path.dirname(os.path.abspath(__file__))
GAME = sys.argv[1]
POOLS = os.path.join(GAME, "src/content/pools")
V = json.load(open(os.path.join(H, "versions.json")))
NUMS = json.load(open(os.path.join(H, "season_numbers.json")))
FR = json.load(open(os.path.join(H, "franchise_codes.json")))  # season team code -> franchise
P = V["persons"]
by_game_id = {p["id"]: bb for bb, p in P.items()}
VS = defaultdict(list)
for v in V["versions"]:
    n = NUMS.get(f"{v['p']}@{v['s']}")
    v["num"] = None if n is None else int(n)
    v["dz"] = str(n) == "00"  # "00" is its own number (shown as 00, not 0)
    v["fr"] = FR.get(v["abbr"], v["abbr"])
    v["frs"] = {FR.get(t, t) for t in [v["abbr"]]}
    VS[v["p"]].append(v)
for vs in VS.values():
    vs.sort(key=lambda v: v["s"])
CURRENT = max(v["s"] for v in V["versions"])
players_json = {p["id"]: p for p in json.load(open(os.path.join(GAME, "src/content/players.json")))}

def current_file(pool):
    return json.load(open(os.path.join(POOLS, f"{pool}.json")))

# ── Building entries ─────────────────────────────────────────────────────────

def slug(s):
    return re.sub(r"^-+|-+$", "", re.sub(r"[^a-z0-9]+", "-", s.lower()))

def career_teams(bb):
    """Franchise nicknames he played for, in order (the version's team goes first in the entry)."""
    seen = []
    for v in VS[bb]:
        if v["team"] not in seen: seen.append(v["team"])
    return seen

# What hand-kept details an existing player keeps (country, the game's spelling of his name).
known = {}
for f in glob.glob(os.path.join(POOLS, "*.json")):
    for e in json.load(open(f)):
        known.setdefault(e["playerId"], {"name": e["name"], "country": e.get("country", ""), "draftYear": e.get("draftYear")})

def career_era(bb):
    """His career's decades, as the game has always shown them ("1990s-2010s")."""
    a, b = (P[bb]["from"] // 10) * 10, (P[bb]["to"] // 10) * 10
    return f"{a}s" if a == b else f"{a}s-{b}s"

def entry(pool, v, team=None):
    p = P[v["p"]]
    k = known.get(p["id"], {})
    team = team or v["team"]
    return {
        "entryId": f"{slug(k.get('name', p['name']))}-{slug(team)}-{v['s']}-{pool}",
        "playerId": p["id"],
        "name": k.get("name", p["name"]),
        "number": v["num"] if v["num"] is not None else 0,
        **({"doubleZero": True} if v["dz"] else {}),
        "positions": v["pos"],
        "era": career_era(v["p"]),
        "team": team,
        "teams": [team] + [t for t in career_teams(v["p"]) if t != team],
        "rating": v["r"],
        "accolades": v["acc"],
        "country": p["country"],
        "rings": v["titles"],
        "draftYear": k.get("draftYear", p["draftYear"]),
        "season": v["s"],
    }

def real(v):
    """A season that counts: 20+ games (or this season's 10+)."""
    return v["g"] >= 20 or (v["partial"] and v["g"] >= 10)

PRIME_GAP = 3
def prime(bb, cap=3, gap=PRIME_GAP, where=lambda v: True):
    vs = [v for v in VS[bb] if real(v) and where(v)] or [v for v in VS[bb] if where(v)]
    if not vs: return []
    best = max(v["r"] for v in vs)
    good = sorted((v for v in vs if v["r"] >= best - gap), key=lambda v: (-v["r"], -v["s"]))
    return good[:cap]

def best(bb, where=lambda v: True):
    vs = prime(bb, cap=1, gap=0, where=where)
    return vs[0] if vs else None

def peak(bb):
    v = best(bb)
    return v["r"] if v else 0

has = lambda v, h: h in v["hon"]
career = lambda bb, h: sum(1 for v in VS[bb] if has(v, h))

# ── Rules ────────────────────────────────────────────────────────────────────

POOL = {}  # pool id -> list of (version, team or None)

def put(pool, versions):
    POOL[pool] = [(v, None) for v in versions]

def persons(pred):
    return [bb for bb in VS if pred(bb)]

def top(bbs, n, key):
    return sorted(bbs, key=key, reverse=True)[:n]

def seasons(pred):
    return [v for vs in VS.values() for v in vs if pred(v)]

def cap_per_player(vs, cap):
    out, n = [], defaultdict(int)
    for v in sorted(vs, key=lambda v: -v["r"]):
        if n[v["p"]] < cap:
            out.append(v); n[v["p"]] += 1
    return out

# Awards: every season he won it.
put("mvps", seasons(lambda v: has(v, "MVP") or has(v, "ABA MVP")))
put("finals-mvps", seasons(lambda v: has(v, "FMVP")))
put("dpoy", seasons(lambda v: has(v, "DPOY")))
put("roty", seasons(lambda v: has(v, "ROY")))
put("sixth-men", seasons(lambda v: has(v, "SMOY")))
put("scoring-champs", seasons(lambda v: has(v, "SCORING")))
put("all-nba", cap_per_player(seasons(lambda v: has(v, "ALLNBA") or has(v, "ALLABA")), 2))
put("all-defense", cap_per_player(seasons(lambda v: has(v, "ALLDEF") or has(v, "DPOY")), 2))
put("defenders", cap_per_player(seasons(lambda v: has(v, "DPOY") or (has(v, "ALLDEF") and career(v["p"], "ALLDEF") >= 2)), 2))
put("all-stars", cap_per_player(seasons(lambda v: has(v, "ALLSTAR")), 2))
# The club itself has nine members: the pool adds the players it already had (near misses), at their best.
club = seasons(lambda v: has(v, "C504090"))
club_people = {v["p"] for v in club}
put("fifty-forty-ninety", club + [best(by_game_id[e["playerId"]]) for e in current_file("fifty-forty-ninety")
                                  if by_game_id.get(e["playerId"]) in VS and by_game_id[e["playerId"]] not in club_people])

# Titles.
put("champions", cap_per_player(seasons(lambda v: has(v, "TITLE") and v["rot"] and v["r"] >= 78), 2))
def three_peat(v):
    if not has(v, "TITLE"): return False
    run = [s for s in range(v["s"] - 2, v["s"] + 3)]
    titles = {w["s"] for w in VS[v["p"]] if has(w, "TITLE") and w["fr"] == v["fr"]}
    return any(all(y in titles for y in run[i:i + 3]) for i in range(3))
put("three-peat", cap_per_player(seasons(lambda v: three_peat(v) and v["rot"]), 2))
put("six-plus-rings", cap_per_player(seasons(lambda v: has(v, "TITLE") and max(w["titles"] for w in VS[v["p"]]) >= 6), 2))
put("no-rings", [v for bb in persons(lambda bb: max(w["titles"] for w in VS[bb]) == 0 and peak(bb) >= 88) for v in prime(bb, 2)])

# Careers.
# Hall of Famers as players (the flag also marks coaches who played a little: they don't reach 80).
put("hall-of-fame", [v for bb in persons(lambda bb: P[bb]["hof"] and peak(bb) >= 80) for v in prime(bb, 2)])
put("all-decades", [v for bb in persons(lambda bb: peak(bb) >= 86) for v in prime(bb, 2)])
def franchises(bb):
    return {v["fr"] for v in VS[bb] if v["rot"]}
put("one-team", [v for bb in persons(lambda bb: len(franchises(bb)) == 1 and sum(v["rot"] for v in VS[bb]) >= 8
                                      and len({v["fr"] for v in VS[bb] if real(v)}) == 1 and peak(bb) >= 82) for v in prime(bb, 2)])
put("journeymen", [best(bb, lambda v, f=f: v["fr"] == f) for bb in persons(lambda bb: len(franchises(bb)) >= 4 and peak(bb) >= 84)
                   for f in sorted(franchises(bb), key=lambda f: -best(bb, lambda v, f=f: v["fr"] == f)["r"])[:2]])
# Undrafted: not picked in any round of an NBA or BAA draft. Players who started in the ABA are left out (its drafts aren't
# in the data: most were ABA picks), but for Connie Hawkins, whom no league drafted; Phil
# Chenier was a 1971 supplementary (hardship) pick.
UNDRAFTED_ABA = {"hawkico01"}
NOT_UNDRAFTED = {"cheniph01"}
put("undrafted", [v for bb in persons(lambda bb: P[bb]["pick"] is None and P[bb]["round"] is None and P[bb]["from"] >= 1950 and peak(bb) >= 80
                                      and (P[bb]["firstLg"] != "ABA" or bb in UNDRAFTED_ABA) and bb not in NOT_UNDRAFTED)
                  for v in prime(bb, 2)])
put("second-rounders", [v for bb in persons(lambda bb: (P[bb]["round"] or 0) >= 2 and peak(bb) >= 84) for v in prime(bb, 2)])
put("number-one-picks", [best(bb) for bb in persons(lambda bb: P[bb]["pick"] == 1 and VS[bb])])

# Positions: his main position that season.
def pos_pool(pool, positions, n, cap=1):
    bbs = top(persons(lambda bb: best(bb, lambda v: v["pos"][0] in positions)), n,
              key=lambda bb: best(bb, lambda v: v["pos"][0] in positions)["r"])
    put(pool, [v for bb in bbs for v in prime(bb, cap, where=lambda v: v["pos"][0] in positions)])
for pool, ps in [("pg-only", ["PG"]), ("sg-only", ["SG"]), ("sf-only", ["SF"]), ("pf-only", ["PF"]), ("c-only", ["C"])]:
    pos_pool(pool, ps, 80)
pos_pool("guards-only", ["PG", "SG"], 160)
pos_pool("wings", ["SF"], 120)
pos_pool("big-men", ["PF", "C"], 180)

# Years: decades and eras, his best season with each team in those years.
def window(pool, lo, hi, min_r, cap=2):
    vs = seasons(lambda v: lo <= v["s"] <= hi and v["rot"] and v["r"] >= min_r and not v["partial"])
    bestper = {}
    for v in vs:
        k = (v["p"], v["fr"])
        if k not in bestper or v["r"] > bestper[k]["r"]: bestper[k] = v
    put(pool, cap_per_player(list(bestper.values()), cap))
for d in range(1960, 2030, 10):
    window(f"{d}s-stars", d, d + 9, 85 if d < 2000 else 86)
window("pre-merger", 1947, 1976, 86)
window("jordan-era", 1985, 1998, 88)
window("showtime-era", 1980, 1989, 88)
window("physical-era", 1999, 2009, 88)
window("spacing-era", 2015, CURRENT - 1, 89)

# This season.
put("modern-day", seasons(lambda v: v["s"] == CURRENT and v["rot"]))

# Numbers: his best season wearing it, the best 30 who wore it.
for f in glob.glob(os.path.join(POOLS, "jersey-*.json")):
    pool = os.path.basename(f)[:-5]
    n = int(pool.split("-")[1])
    wore = lambda v: v["num"] == n and not v["dz"] and v["rot"]
    bbs = top(persons(lambda bb: best(bb, wore)), 30, key=lambda bb: best(bb, wore)["r"])
    put(pool, [best(bb, wore) for bb in bbs])

# Teams: the franchise's best players there, his best season there (and his best in a second number).
TEAM_POOLS = {"lakers-legends": "LAL", "celtics-legends": "BOS", "bulls-legends": "CHI", "warriors-legends": "GSW",
              "knicks-legends": "NYK", "heat-legends": "MIA", "sixers-legends": "PHI", "rockets-legends": "HOU",
              "suns-legends": "PHO", "mavs-legends": "DAL", "spurs-legends": "SAS", "bucks-legends": "MIL",
              # The other 18 (Dec 2026). A franchise's whole history: the Nets from the ABA on, the
              # Clippers from Buffalo, the Thunder with the SuperSonics, the Kings from Rochester,
              # the Wizards from the Bullets; Charlotte's Hornets and Bobcats are one franchise,
              # New Orleans' Hornets years are the Pelicans'.
              "hawks-legends": "ATL", "nets-legends": {"NJN", "BRK"}, "hornets-legends": {"CHH", "CHA", "CHO"},
              "cavs-legends": "CLE", "nuggets-legends": "DEN", "pistons-legends": "DET", "pacers-legends": "IND",
              "clippers-legends": "LAC", "grizzlies-legends": {"MEM", "VAN"}, "wolves-legends": "MIN",
              "pelicans-legends": {"NOH", "NOK", "NOP"}, "thunder-legends": "OKC", "magic-legends": "ORL",
              "blazers-legends": "POR", "kings-legends": "SAC", "raptors-legends": "TOR", "jazz-legends": "UTA",
              "wizards-legends": "WAS"}
def on(fr):
    return lambda v: v["fr"] == fr or fr in {FR.get(t, t) for t in []}
def team_value(bb, frs):
    """Best season there, plus a little for every rotation season there (a legend stayed)."""
    there = [v for v in VS[bb] if v["fr"] in frs and real(v)]
    return max(v["r"] for v in there) + 0.6 * min(10, sum(v["rot"] for v in there)) if there else 0
for pool, fr in TEAM_POOLS.items():
    frs = fr if isinstance(fr, set) else {fr}
    bbs = top(persons(lambda bb: any(v["fr"] in frs and real(v) for v in VS[bb])), 50, key=lambda bb: team_value(bb, frs))
    out = []
    for bb in bbs:
        b = best(bb, lambda v: v["fr"] in frs)
        out.append(b)
        other = best(bb, lambda v: v["fr"] in frs and v["num"] is not None and v["num"] != b["num"] and v["rot"])
        if other and other["r"] >= b["r"] - 6: out.append(other)
    put(pool, out)

RIVALS = {"lakers-vs-celtics": [("LAL", 1959, 1969), ("BOS", 1959, 1969), ("LAL", 1980, 1989), ("BOS", 1980, 1989), ("LAL", 2008, 2010), ("BOS", 2008, 2010)],
          "bulls-vs-pistons": [("CHI", 1987, 1991), ("DET", 1987, 1991)],
          "heat-vs-knicks": [("MIA", 1997, 2000), ("NYK", 1997, 2000), ("MIA", 2012, 2013), ("NYK", 2012, 2013)],
          "warriors-vs-cavaliers": [("GSW", 2015, 2018), ("CLE", 2015, 2018)],
          "spurs-vs-lakers": [("SAS", 1999, 2013), ("LAL", 1999, 2013)],
          "celtics-vs-sixers": [("BOS", 1960, 1969), ("PHI", 1960, 1969), ("BOS", 1980, 1985), ("PHI", 1980, 1985), ("BOS", 2018, 2023), ("PHI", 2018, 2023)],
          # Dec 2026: the years of their playoff meetings (seasons by the year they ended).
          "celtics-vs-pistons": [("BOS", 1985, 1991), ("DET", 1985, 1991)],
          "knicks-vs-pacers": [("NYK", 1993, 2000), ("IND", 1993, 2000)],
          "lakers-vs-kings": [("LAL", 2000, 2004), ("SAC", 2000, 2004)],
          "suns-vs-spurs": [("PHO", 2003, 2010), ("SAS", 2003, 2010)],
          "warriors-vs-rockets": [("GSW", 2015, 2019), ("HOU", 2015, 2019)],
          "heat-vs-celtics": [("MIA", 2010, 2014), ("BOS", 2010, 2014), ("MIA", 2020, 2023), ("BOS", 2020, 2023)]}
for pool, spans in RIVALS.items():
    vs = seasons(lambda v: v["rot"] and any(v["fr"] == fr and a <= v["s"] <= b for fr, a, b in spans))
    per_team = defaultdict(dict)
    for v in vs:
        k = v["p"]
        if k not in per_team[v["fr"]] or v["r"] > per_team[v["fr"]][k]["r"]: per_team[v["fr"]][k] = v
    out = []
    for fr, d in per_team.items():
        out += sorted(d.values(), key=lambda v: -v["r"])[:12]
    put(pool, out)

# ── More rules ───────────────────────────────────────────────────────────────

# Under six feet: the best players listed under 6-0.
put("under-six-feet", [v for bb in top(persons(lambda bb: (P[bb].get("height") or 99) < 72 and any(real(v) for v in VS[bb])), 40, key=peak)
                       for v in prime(bb, 2)])
# International: the best players from outside the USA (country of birth, or the one he plays for).
put("international", [v for bb in top(persons(lambda bb: P[bb]["country"] != "USA"), 80, key=peak) for v in prime(bb, 2)])
# Sharpshooters: the most threes made by career 38% shooters (1,500+ attempts), at their best.
import pandas as pd
tot = pd.read_csv(os.path.join(H, "repo/Data/Player Totals.csv"))
tot = tot[~tot.team.str.match(r"^\dTM$|^TOT$", na=False)]
threes = tot.groupby("player_id")[["x3p", "x3pa"]].sum()
threes = threes[(threes.x3pa >= 1500) & (threes.x3p / threes.x3pa >= 0.38)].sort_values("x3p", ascending=False)
put("sharpshooters", [v for bb in [b for b in threes.index if b in VS][:40] for v in prime(bb, 2)])

# Two-way: seasons on an All-NBA team and an All-Defensive team (or DPOY) at once.
put("two-way", cap_per_player(seasons(lambda v: (has(v, "ALLNBA") or has(v, "ALLABA")) and (has(v, "ALLDEF") or has(v, "DPOY"))), 2))
# Dynasties: rotation players' title seasons with a franchise that won three titles in five years.
# The champion each season (and league) is the franchise most of its title winners played for:
# a player traded away midseason keeps the title on his record, under another team.
from collections import Counter
_c = defaultdict(Counter)
for vs in VS.values():
    for v in vs:
        if has(v, "TITLE") and v["rot"]: _c[(v["s"], v["lg"])][v["fr"]] += 1
CHAMP = {k: c.most_common(1)[0][0] for k, c in _c.items()}
TITLES = defaultdict(set)
for (y, lg), fr in CHAMP.items(): TITLES[fr].add(y)
def dynasty(v):
    if not (has(v, "TITLE") and v["rot"] and CHAMP.get((v["s"], v["lg"])) == v["fr"]): return False
    won = TITLES[v["fr"]]
    return any(sum(1 for y in won if a <= y <= a + 4) >= 3 and a <= v["s"] <= a + 4 for a in range(v["s"] - 4, v["s"] + 1))
put("dynasty", cap_per_player(seasons(dynasty), 2))
# Second act: stars whose best season came on a later team than their first (his best there).
# (He had played three or more seasons for his first team, and peaked at 89 or better.)
def second_act(bb):
    first = next((v["fr"] for v in VS[bb] if real(v)), None)
    b = best(bb)
    return (b is not None and first is not None and b["fr"] != first and b["r"] >= 89
            and sum(1 for v in VS[bb] if v["fr"] == first and real(v)) >= 3)
put("second-act", [best(bb) for bb in persons(second_act)])
# Floor raisers: the seasons a star stood furthest above his best teammate (rotation players).
team_best = defaultdict(list)
for vs in VS.values():
    for v in vs:
        if v["rot"]: team_best[(v["s"], v["abbr"])].append(v)
gaps = []
for k, vs in team_best.items():
    vs = sorted(vs, key=lambda v: -v["r"])
    if len(vs) >= 2 and vs[0]["r"] >= 88: gaps.append((vs[0]["r"] - vs[1]["r"], vs[0]))
put("floor-raisers", cap_per_player([v for gap, v in sorted(gaps, key=lambda g: -g[0]) if gap >= 8], 2)[:60])
# Versatile: seasons he played three positions (Basketball-Reference's play-by-play estimates).
three = lambda v: len(v["pos"]) >= 3 and v["rot"]
put("versatile", [best(bb, three) for bb in top(persons(lambda bb: best(bb, three)), 40, key=lambda bb: best(bb, three)["r"])])

# ── Hand-picked pools (hand_pools.py): who's in each, and where the list comes from ──

import unicodedata
from hand_pools import (RANKINGS, RANKED, from_list, FILMS, TOON_POOL, CHARACTERS, RAPPERS, POP, BROTHERS, DADS_AND_SONS,
                        OLYMPICS, RETIRED, SOURCED, VOTE_LEADERS, BIG3, CELEBRITY_MVPS)
key = lambda n: "".join(c for c in unicodedata.normalize("NFD", n).encode("ascii", "ignore").decode().lower() if c.isalnum())
career_names = pd.read_csv(os.path.join(H, "repo/Data/Player Career Info.csv"))
NAMES = defaultdict(set)
for bb, p in P.items(): NAMES[key(p["name"])].add(bb)
for r in career_names.itertuples(): NAMES[key(r.player)].add(r.player_id)
missing = defaultdict(list)

def who(name, pool, year=None, every=False):
    """The person(s) a name means: in a year's window when given, else the better player."""
    k = key(name)
    c = [bb for bb in NAMES.get(k, ()) if VS.get(bb)]
    if not c and k.endswith("jr"): c = [bb for bb in NAMES.get(k[:-2], ()) if VS.get(bb)]
    if not c:
        missing[pool].append(name); return []
    if every: return c
    if year is not None:
        fit = [bb for bb in c if P[bb]["from"] - 8 <= year <= P[bb]["to"] + 30]
        c = fit or c
        # an Olympian before his NBA career, or a film cameo: the one closest in time
        return [min(c, key=lambda bb: (0 if P[bb]["from"] - 8 <= year <= P[bb]["to"] + 30 else 1, abs(P[bb]["from"] - year)))]
    return [max(c, key=peak)]

def primes(pool, names, cap=2, every=False):
    """Each name's prime seasons. "Name@2008" is the one of that name who played in 2008."""
    out = []
    for n in names:
        name, _, year = n.partition("@")
        for bb in who(name, pool, every=every, year=int(year) if year else None):
            out += prime(bb, cap)
    put(pool, out)

def role_holders(pool, rows):
    """Players who later held a job (coach, GM), from (name, first year in it): a player of that
    name who was in the league before then. Printed for review: a namesake who never played
    (a coach called Mike Brown) is a different man."""
    out = []
    for name, start in rows:
        k = key(name)
        cands = NAMES.get(k) or NAMES.get(k[:-2] if k.endswith("jr") else k, ())
        c = [bb for bb in cands if VS.get(bb) and P[bb]["from"] <= start and start - P[bb]["from"] <= 45]
        if k.endswith("jr"): c = sorted(c, key=lambda bb: -P[bb]["from"])[:1]  # the son
        elif c: c = [max(c, key=peak)] if not any(P[bb]["from"] > start - 30 for bb in c) else [min(c, key=lambda bb: start - P[bb]["from"])]
        out += c
    print(f"  {pool} matches: " + ", ".join(f"{P[bb]['name']} ({P[bb]['from']}-{P[bb]['to']})" for bb in out))
    return out

for pool, names in RANKINGS.items(): primes(pool, names)
# GOAT debate: the consensus top 15 of the ranked lists.
score, spelled = defaultdict(lambda: [0, 0.0]), {}
for f in RANKED:
    for i, n in enumerate(from_list(f)[:15]):
        score[key(n)][0] += 1; score[key(n)][1] += i; spelled[key(n)] = n
goat = sorted(score, key=lambda k: (-score[k][0], score[k][1] / score[k][0]))[:15]
print("  GOAT debate:", ", ".join(spelled[k] for k in goat))
primes("goat-debate", [spelled[k] for k in goat])
for pool, names in POP.items(): primes(pool, names)
primes("nba-brothers", [n for group in BROTHERS for n in group], every=True)
primes("nba-dads-and-sons", list(dict.fromkeys(n for pair in DADS_AND_SONS for n in pair)), every=True)
usa = []
for year, names in OLYMPICS.items():
    for n in names:
        for bb in who(n, "team-usa", year=year):
            # the US Olympic team: his best season, and the season of those Games when he was in the NBA
            usa += prime(bb, 1) + [v for v in VS[bb] if v["s"] == year + 1 and real(v)][:1]
put("team-usa", usa)
primes("retired-jerseys", RETIRED)
for pool, names in SOURCED.items(): primes(pool, names)
primes("big3", BIG3)

# Head coaches and front offices: Basketball-Reference's coach and executive indexes.
def rows_of(f):
    out = []
    for l in open(os.path.join(H, "lists", f)):
        if l.startswith("#") or not l.strip(): continue
        parts = [x.strip() for x in l.split(",")]
        if f.startswith("coaches"):  # "Last, First, From-To"
            out.append((f"{parts[1]} {parts[0]}", int(parts[2].split("-")[0])))
        else:  # "Name, first year"
            out.append((parts[0], int(parts[1])))
    return out
NOT_THE_PLAYER = set(json.load(open(os.path.join(H, "lists", "namesakes.json")))) if os.path.exists(os.path.join(H, "lists", "namesakes.json")) else set()
for pool, f in [("head-coaches", "coaches-bbref.txt"), ("front-office", "executives-bbref.txt")]:
    put(pool, [v for bb in role_holders(pool, rows_of(f)) if bb not in NOT_THE_PLAYER for v in prime(bb, 2)])
# Fan Favorites: the seasons each All-Star fan-vote leader led the vote.
put("fan-favorites", [v for year, n in VOTE_LEADERS.items() for bb in who(n, "fan-favorites")
                      for v in VS[bb] if v["s"] == year][:200])

# Families: who goes with whom, for drafting them as package deals (src/content/families.json).
def family_ids(group, pool):
    ids = []
    for n in group:
        ids += [P[bb]["id"] for bb in who(n, pool, every=True)]
    return list(dict.fromkeys(ids))
FAMILIES = {
    "nba-brothers": [g for g in (family_ids(grp, "nba-brothers") for grp in BROTHERS) if len(g) >= 2],
    "nba-dads-and-sons": [g for g in (family_ids(pair, "nba-dads-and-sons") for pair in DADS_AND_SONS) if len(g) == 2],
}

# Films: each NBA player at the season the film came out (his prime if he had retired). The
# second Space Jam's few players join the first's pool.
for pool, (year, names) in FILMS.items():
    out = []
    for n in names:
        for bb in who(n, pool, year=year):
            then = [v for v in VS[bb] if v["s"] == year]
            before = [v for v in VS[bb] if v["s"] < year]
            if then: out.append(max(then, key=lambda v: v["r"]))
            elif P[bb]["to"] < year: out += prime(bb, 1)  # retired: as he was at his best
            elif before: out.append(before[-1])  # out that season (hurt, or abroad): his last before it
            else: out.append(VS[bb][0])  # not in the league yet: his first season
    target = "space-jam" if pool == "space-jam-a-new-legacy" else pool
    POOL[target] = POOL.get(target, []) + [(v, None) for v in out]

# Characters: one who has a player's talent (a Monstar) or is his avatar (the Goon Squad) is
# rated, placed and numbered as that player was that season.
def resolve(c):
    c = dict(c)
    if "as" in c:
        name, year = c.pop("as")
        bb = who(name, "characters")[0]
        v = max((w for w in VS[bb] if w["s"] == year), key=lambda w: w["r"])
        c.update(rating=v["r"], positions=v["pos"], number=v["num"] or 0)
        if v["dz"]: c["doubleZero"] = True
    return c
chars = [resolve(c) for c in CHARACTERS]
toons = {"Monstars", "Goon Squad", "Toon Squad"}
POOL[TOON_POOL] = [(None, c) for c in chars if c["team"] in toons]
POOL["fictional-legends"] = [(None, c) for c in chars if c["team"] not in toons]
POOL["rappers"] = [(None, dict(r)) for r in RAPPERS]
POOL["celebrity-mvps"] = [(None, dict(r)) for r in CELEBRITY_MVPS]
for pool, names in missing.items():
    print(f"  {pool}: not found: {', '.join(names)}")

# ── Write ────────────────────────────────────────────────────────────────────

json.dump(FAMILIES, open(os.path.join(GAME, "src/content/families.json"), "w"), indent=1)
sizes = {}
for pool, items in POOL.items():
    rows, seen = [], set()
    for v, e in items:
        if v is None and e is not None:
            if not e.get("entryId"): e["entryId"] = f"{slug(e['name'])}-{slug(e['team'])}-{pool}"
            rows.append(e); continue
        if v is None: continue
        k = (v["p"], v["s"])
        if k in seen: continue
        seen.add(k)
        rows.append(entry(pool, v))
    rows.sort(key=lambda e: (-e["rating"], e["name"]))
    sizes[pool] = (len(rows), len({r["playerId"] for r in rows}))
    with open(os.path.join(POOLS, f"{pool}.json"), "w") as out:
        json.dump(rows, out, indent=2, ensure_ascii=False)
        out.write("\n")
for pool, (n, people) in sorted(sizes.items(), key=lambda kv: kv[1][1]):
    flag = "  <-- fewer than 10 players" if people < 10 else ""
    print(f"{pool}: {n} seasons, {people} players{flag}")
print("total entries", sum(n for n, _ in sizes.values()))
