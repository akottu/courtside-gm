"""
Builds every pool from player versions (versions.json, season_numbers.json) by its rule.

Each pool is a set of season versions; a draft deals one version per player. The rules:
  * prime: a player's best seasons, within PRIME_GAP of his best, at most a few.
  * Rule pools pick players and seasons from the data (teams, decades, awards, positions,
    numbers, the draft, careers).
  * Hand-picked pools keep their players (as in the pool files today) and take each one's
    prime seasons; film pools take each player's season of the film's year.
  * Pools of people who aren't NBA players (movie characters, rappers) are left as they are.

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
        "positions": v["pos"],
        "era": career_era(v["p"]),
        "team": team,
        "teams": [team] + [t for t in career_teams(v["p"]) if t != team],
        "rating": v["r"],
        "accolades": v["acc"],
        "country": k.get("country") or ("USA" if p.get("usCollege") else ""),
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
put("undrafted", [v for bb in persons(lambda bb: P[bb]["pick"] is None and P[bb]["from"] >= 1950 and peak(bb) >= 80) for v in prime(bb, 2)])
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
    bbs = top(persons(lambda bb: best(bb, lambda v: v["num"] == n and v["rot"])), 30,
              key=lambda bb: best(bb, lambda v: v["num"] == n and v["rot"])["r"])
    put(pool, [best(bb, lambda v: v["num"] == n and v["rot"]) for bb in bbs])

# Teams: the franchise's best players there, his best season there (and his best in a second number).
TEAM_POOLS = {"lakers-legends": "LAL", "celtics-legends": "BOS", "bulls-legends": "CHI", "warriors-legends": "GSW",
              "knicks-legends": "NYK", "heat-legends": "MIA", "sixers-legends": "PHI", "rockets-legends": "HOU",
              "suns-legends": "PHO", "mavs-legends": "DAL", "spurs-legends": "SAS", "bucks-legends": "MIL"}
def on(fr):
    return lambda v: v["fr"] == fr or fr in {FR.get(t, t) for t in []}
def team_value(bb, fr):
    """Best season there, plus a little for every rotation season there (a legend stayed)."""
    there = [v for v in VS[bb] if v["fr"] == fr and real(v)]
    return max(v["r"] for v in there) + 0.6 * min(10, sum(v["rot"] for v in there)) if there else 0
for pool, fr in TEAM_POOLS.items():
    bbs = top(persons(lambda bb: any(v["fr"] == fr and real(v) for v in VS[bb])), 50, key=lambda bb: team_value(bb, fr))
    out = []
    for bb in bbs:
        b = best(bb, lambda v: v["fr"] == fr)
        out.append(b)
        other = best(bb, lambda v: v["fr"] == fr and v["num"] is not None and v["num"] != b["num"] and v["rot"])
        if other and other["r"] >= b["r"] - 6: out.append(other)
    put(pool, out)

RIVALS = {"lakers-vs-celtics": [("LAL", 1959, 1969), ("BOS", 1959, 1969), ("LAL", 1980, 1989), ("BOS", 1980, 1989), ("LAL", 2008, 2010), ("BOS", 2008, 2010)],
          "bulls-vs-pistons": [("CHI", 1987, 1991), ("DET", 1987, 1991)],
          "heat-vs-knicks": [("MIA", 1997, 2000), ("NYK", 1997, 2000), ("MIA", 2012, 2013), ("NYK", 2012, 2013)],
          "warriors-vs-cavaliers": [("GSW", 2015, 2018), ("CLE", 2015, 2018)],
          "spurs-vs-lakers": [("SAS", 1999, 2013), ("LAL", 1999, 2013)],
          "celtics-vs-sixers": [("BOS", 1960, 1969), ("PHI", 1960, 1969), ("BOS", 1980, 1985), ("PHI", 1980, 1985), ("BOS", 2018, 2023), ("PHI", 2018, 2023)]}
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

# ── Hand-picked pools: the same players, their prime seasons ─────────────────

NOT_NBA = {"fictional-legends", "rappers"}
FILM_YEAR = {"space-jam": 1996, "space-jam-2": 2021, "uncle-drew": 2018, "like-mike": 2002, "hustle": 2022, "blue-chips": 1994}
report = defaultdict(list)
for f in sorted(glob.glob(os.path.join(POOLS, "*.json"))):
    pool = os.path.basename(f)[:-5]
    if pool in POOL or pool in NOT_NBA: continue
    out = []
    for e in current_file(pool):
        bb = by_game_id.get(e["playerId"])
        if not bb or not VS.get(bb):
            out.append((None, e)); continue  # not an NBA player: kept as he is
        if pool in FILM_YEAR:
            y = FILM_YEAR[pool]
            # The season the film was made in (it ends in the film's year), or his last before it.
            vs = [v for v in VS[bb] if v["s"] <= y] or VS[bb]
            out.append((max(vs, key=lambda v: (v["s"] if v["s"] <= y else 0, v["r"])), None))
        else:
            for v in prime(bb, 2):
                out.append((v, None))
    # One entry per player season.
    seen, dedup = set(), []
    for v, e in out:
        k = (v["p"], v["s"]) if v else ("kept", e["playerId"])
        if k not in seen:
            seen.add(k); dedup.append((v, e))
    POOL[pool] = dedup
    report["hand-picked"].append(pool)

# ── Write ────────────────────────────────────────────────────────────────────

sizes = {}
for pool, items in POOL.items():
    rows, seen = [], set()
    for v, e in items:
        if v is None and e is not None:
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
