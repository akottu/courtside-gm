"""
Puts every pool entry on a season version (versions.json, from versions.py): same pools,
same players, now "2003 Kobe Bryant, Lakers" with that season's rating, positions and
accolades as of then. Jersey numbers stay as they are (checked season by season later).

Which season: the player's best season that fits the pool —
  his team in the pool (that franchise under any name),
  the pool's years (decade pools, the eras, pre-merger),
  and the pool's honour (MVPs: an MVP season, champions: a title season, ...).
Rotation seasons first (20+ games as a rotation player); if none fits, any season.
A team pool can take a season he split, as that team (his stint there). A team-pool entry
with no season on that team stays as it was (left for the pool audit).
Modern Day is this season (today's team).

  python3 map_pools.py /path/to/courtside-gm
"""
import json, os, re, sys, glob
from collections import defaultdict

H = os.path.dirname(os.path.abspath(__file__))
GAME = sys.argv[1]
V = json.load(open(os.path.join(H, "versions.json")))
ids = json.load(open(os.path.join(H, "player_ids.json")))  # game id -> bbref id
# The number he wore that season (season_numbers.py).
NUMS = json.load(open(os.path.join(H, "season_numbers.json"))) if os.path.exists(os.path.join(H, "season_numbers.json")) else {}
by_person = defaultdict(list)
for v in V["versions"]:
    n = NUMS.get(f"{v['p']}@{v['s']}")
    v["num"] = None if n is None else int(n)  # "00" is shown as 0 (numbers are numbers in the game)
    by_person[v["p"]].append(v)
LAST = max(v["s"] for v in V["versions"])

FRANCHISE = [
    {"Royals", "Kings"}, {"Bullets", "Wizards", "Packers", "Zephyrs"}, {"Nationals", "76ers"},
    {"Braves", "Clippers"}, {"SuperSonics", "Thunder"}, {"Hornets", "Pelicans"}, {"Bobcats", "Hornets"},
    {"Lakers"}, {"Warriors"}, {"Hawks", "Blackhawks"}, {"Pistons"}, {"Rockets"}, {"Nets", "Americans"},
    {"Nuggets", "Rockets"}, {"Spurs", "Chaparrals"}, {"Pacers"}, {"Grizzlies"}, {"Jazz"},
]
def same_franchise(pool_team, version_team):
    names = set(pool_team.split("/"))
    if version_team in names: return 2
    return 1 if any(version_team in f and names & f for f in FRANCHISE) else 0

YEARS = {f"{d}s-stars": (d, d + 9) for d in range(1960, 2030, 10)}
YEARS.update({"pre-merger": (1947, 1976), "jordan-era": (1985, 1998), "showtime-era": (1980, 1989),
              "physical-era": (1999, 2009), "spacing-era": (2015, LAST)})
HONOUR = {"mvps": "MVP", "finals-mvps": "Finals MVP", "dpoy": "DPOY", "all-nba": "All-NBA", "all-defense": "All-Defense",
          "all-stars": "All-Star", "champions": "Champion", "dynasty": "Champion", "three-peat": "Champion",
          "six-plus-rings": "Champion", "scoring-champs": "SCORING", "roty": "ROY", "sixth-men": "SMOY"}

def has(v, honour):
    if honour == "SCORING": return any("Scoring Champ" in a for a in v["acc"]) and v.get("_scoring")
    if honour in ("ROY", "SMOY"): return v.get("_" + honour)
    return any(l == honour or l.startswith(honour + " ") for l in v["labels"])

# Season honours not in labels: ROY, Sixth Man, scoring title (from how the counts grow).
for vs in by_person.values():
    vs.sort(key=lambda v: v["s"])
    prev = []
    for v in vs:
        cur = v["acc"]
        def count(lst, word):
            for a in lst:
                if a.endswith(word):
                    m = re.match(r"(\d+)x ", a)
                    return int(m.group(1)) if m else 1
            return 0
        v["_scoring"] = count(cur, "Scoring Champ") > count(prev, "Scoring Champ")
        v["_ROY"] = "Rookie of the Year" in cur and "Rookie of the Year" not in prev
        v["_SMOY"] = count(cur, "Sixth Man") + count(cur, "Sixth Man of the Year") > count(prev, "Sixth Man") + count(prev, "Sixth Man of the Year")
        prev = cur

TEAM_POOL = lambda pool: pool.endswith("-legends") or "-vs-" in pool

def on_team(e, v):
    """How well a season fits the entry's team: 2 his main team that season, 1 a stint there."""
    if same_franchise(e["team"], v["team"]): return 2
    return 1 if any(same_franchise(e["team"], t) for t in v.get("stints", [])) else 0

def number_wanted(pool, e):
    """A jersey pool's number; an entry for a number he wore part of his career ("kobe-bryant-8-...")."""
    if pool.startswith("jersey-"): return int(pool.split("-")[1])
    m = re.match(re.escape(re.sub(r"[^a-z0-9]+", "-", e["name"].lower()).strip("-")) + r"-(\d+)-", e["entryId"])
    return int(m.group(1)) if m else None

def pick(pool, e, vs, taken):
    lo, hi = YEARS.get(pool, (0, 9999))
    want = number_wanted(pool, e)
    if want is not None:
        vs = [v for v in vs if v["num"] == want] or vs
    honour = HONOUR.get(pool)
    def score(v):
        return (
            on_team(e, v) > 0,
            v["s"] not in taken,  # a second entry for him in this pool is another season
            lo <= v["s"] <= hi,
            bool(honour) and bool(has(v, honour)),
            v["rot"],
            v["num"] == e["number"],  # the number the pool has him in, when it was his that season
            not v["partial"],  # this season only when nothing else fits (a player who just joined)
            same_franchise(e["team"], v["team"]),
            v["r"],
        )
    return max(vs, key=score)

def decade(y):
    return f"{(y // 10) * 10}s"

report = defaultdict(list)
for f in sorted(glob.glob(os.path.join(GAME, "src/content/pools/*.json"))):
    pool = os.path.basename(f)[:-5]
    entries = json.load(open(f))
    seen = defaultdict(set)  # person -> seasons already in this pool
    drop = []
    for e in entries:
        e.pop("season", None)
        bb = ids.get(str(e["playerId"]))
        vs = by_person.get(bb) if bb else None
        if not vs:
            continue
        if pool == "modern-day":
            v = vs[-1] if vs[-1]["partial"] else None
            if not v:
                report["modern day, no games this season"].append(e["name"])
                continue
        else:
            v = pick(pool, e, vs, seen[e["playerId"]])
            if v["s"] in seen[e["playerId"]]:
                drop.append(e)  # the same season twice: one entry is enough
                continue
            seen[e["playerId"]].add(v["s"])
        fit = on_team(e, v)
        if fit == 0 and (TEAM_POOL(pool) or pool == "modern-day"):
            report["left as it was (no season on that team)"].append(f"{pool}: {e['name']} {e['team']}")
            continue
        team = v["team"]
        if fit == 1:
            team = next(t for t in v["stints"] if same_franchise(e["team"], t))
        elif fit == 0:
            report["team changed"].append(f"{pool}: {e['name']} {e['team']} -> {v['s']} {v['team']}")
        e["season"] = v["s"]
        e["team"] = team
        e["teams"] = [team] + [t for t in e["teams"] if t != team and not same_franchise(t, team)]
        e["rating"] = v["r"]
        e["positions"] = v["pos"]
        e["accolades"] = v["acc"]
        e["rings"] = v["titles"]
        e["era"] = decade(v["s"])
        if v["num"] is not None:
            e["number"] = v["num"]
        slug = lambda s: re.sub(r"^-+|-+$", "", re.sub(r"[^a-z0-9]+", "-", s.lower()))
        e["entryId"] = f"{slug(e['name'])}-{slug(e['team'])}-{v['s']}-{pool}"
    entries = [e for e in entries if not any(e is d for d in drop)]
    if drop: report["repeat dropped"] += [f"{pool}: {e['name']}" for e in drop]
    # Keep the file's own formatting (2-space JSON).
    with open(f, "w") as out:
        json.dump(entries, out, indent=2, ensure_ascii=False)
        out.write("\n")

for k, lines in report.items():
    print(f"{k}: {len(lines)}")
    for l in lines[:400]: print("  ", l)
