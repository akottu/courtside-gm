"""
Player versions: one per player-season, for everyone who was ever a rotation player
(a top-8-per-team score in some season with 20+ games; this season, 10+), plus the
players the game already has.

Reads season_ratings2.csv (rate2.py), the Basketball-Reference tables in repo/Data and
the award files here. Writes versions.json:

  { "persons": { bbrefId: { id, name, draftYear, hof, from, to } },
    "versions": [ { p: bbrefId, s: season, lg, team, abbr, pos: [..], r: rating,
                    g, mp, rot: bool, acc: [..], titles, labels: [..] } ] }

A season split between teams goes to the team he made more of an impact on (win
shares there, then minutes). Accolades are as of the end of that season.
"""
import json, os, re, sys
from collections import defaultdict
import pandas as pd

H = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(H, "repo", "Data")
GAME = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/courtside-gm"
CURRENT = 2027  # the season under way

s = pd.read_csv(os.path.join(H, "season_ratings2.csv"))
ids = json.load(open(os.path.join(H, "player_ids.json")))  # game id -> bbref id
game_of = {v: int(k) for k, v in ids.items()}
players = {p["id"]: p for p in json.load(open(os.path.join(GAME, "src/content/players.json")))}

# Everyone who ever played gets versions; "rot" marks a rotation season (a top-8-per-team
# score with 20+ games; this season, 10+), which the pools' rules lean on.
s["rot"] = [(q <= 8) and (g >= 20 or (y == CURRENT and g >= 10)) for q, g, y in zip(s.q, s.g, s.season)]

# Team by impact for split seasons.
adv = pd.read_csv(os.path.join(D, "Advanced.csv"))
adv = adv[~adv.team.str.match(r"^\dTM$|^TOT$", na=False)].copy()
adv["ws"] = pd.to_numeric(adv.ws, errors="coerce").fillna(0)
adv["mp"] = pd.to_numeric(adv.mp, errors="coerce").fillna(0)
adv = adv.sort_values(["ws", "mp"], ascending=False)
main_team, stints = {}, defaultdict(list)
for r in adv.itertuples():
    main_team.setdefault((r.season, r.lg, r.player_id), r.team)
    stints[(r.season, r.lg, r.player_id)].append(r.team)

abbr = pd.read_csv(os.path.join(D, "Team Abbrev.csv"))
full_name = {(r.season, r.lg, r.abbreviation): r.team for r in abbr.itertuples()}
TWO_WORD = ("Trail Blazers", "Red Skins")
def nickname(full):
    if full == "Spirits of St. Louis": return "Spirits"
    for t in TWO_WORD:
        if full.endswith(t): return t
    return full.split()[-1]

# Positions: the season's listed position first; then what he also played
# (play-by-play shares from 1997, otherwise his other listed positions over his career).
pbp = pd.read_csv(os.path.join(D, "Player Play By Play.csv"))
pbp = pbp.sort_values("mp", ascending=False).drop_duplicates(["season", "lg", "player_id"])
shares = {}
for r in pbp.itertuples():
    sh = {k: v for k, v in (("PG", r.pg_percent), ("SG", r.sg_percent), ("SF", r.sf_percent),
                            ("PF", r.pf_percent), ("C", r.c_percent)) if pd.notna(v)}
    shares[(r.season, r.lg, r.player_id)] = sh
career_pos = defaultdict(lambda: defaultdict(float))
for r in adv.itertuples():
    if isinstance(r.pos, str):
        for i, p in enumerate(r.pos.split("-")):
            career_pos[r.player_id][p] += r.mp * (1 if i == 0 else 0.5)
ORDER = ["PG", "SG", "SF", "PF", "C"]
def positions(season, lg, pid, listed):
    """The season's listed position, then what else he played: that season's play-by-play
    shares (1997 on), the game's own list for him, his other listed positions over his career."""
    first = listed.split("-")[0] if isinstance(listed, str) and listed.split("-")[0] in ORDER else None
    cand = [first] if first else []
    sh = shares.get((season, lg, pid))
    if sh:
        cand += [p for p, v in sorted(sh.items(), key=lambda kv: -kv[1]) if v >= 15]
    gp = players.get(game_of.get(pid, -1))
    if gp: cand += gp["positions"]
    cp = career_pos.get(pid, {})
    tot = sum(cp.values()) or 1
    cand += [p for p, v in sorted(cp.items(), key=lambda kv: -kv[1]) if v / tot >= 0.15]
    out = []
    for p in cand:
        if p in ORDER and p not in out: out.append(p)
    if not out: out = ["SF"]
    # Neighbouring positions only (a C who once logged PG minutes isn't a PG).
    i0 = ORDER.index(out[0])
    out = [out[0]] + [p for p in out[1:] if abs(ORDER.index(p) - i0) <= 2]
    return out[:3]

# Honours by season.
hon = defaultdict(list)  # (season, pid) -> [kind]
aw = pd.read_csv(os.path.join(D, "Player Award Shares.csv"))
AW = {"nba mvp": "MVP", "aba mvp": "ABA MVP", "nba dpoy": "DPOY", "nba roy": "ROY", "aba roy": "ROY",
      "baa roy": "ROY", "nba smoy": "SMOY", "nba mip": "MIP"}
for r in aw[aw.winner == True].itertuples():
    if r.award in AW: hon[(r.season, r.player_id)].append(AW[r.award])
eos = pd.read_csv(os.path.join(D, "End of Season Teams.csv"))
for r in eos.itertuples():
    if r.type in ("All-NBA", "All-BAA"): hon[(r.season, r.player_id)].append("ALLNBA")
    elif r.type == "All-ABA": hon[(r.season, r.player_id)].append("ALLABA")
    elif r.type == "All-Defense": hon[(r.season, r.player_id)].append("ALLDEF")
alls = pd.read_csv(os.path.join(D, "All-Star Selections.csv"))
for r in alls.drop_duplicates(["season", "player_id"]).itertuples():
    hon[(r.season, r.player_id)].append("ALLSTAR")

name_season = {}
for r in s.itertuples():
    name_season.setdefault((r.season, r.player), r.player_id)
def pid_of(season, name):
    for y in (season, season - 1, season + 1):
        if (y, name) in name_season: return name_season[(y, name)]
    m = s[s.player == name]
    return m.player_id.iloc[0] if len(m) else None

# The 2025-26 awards the dataset doesn't have yet (NBA voting results, pr.nba.com).
for name, kind in [("Shai Gilgeous-Alexander", "MVP"), ("Victor Wembanyama", "DPOY"), ("Cooper Flagg", "ROY"),
                   ("Keldon Johnson", "SMOY"), ("Nickeil Alexander-Walker", "MIP")]:
    p = pid_of(2026, name)
    if p and kind not in hon[(2026, p)]: hon[(2026, p)].append(kind)
have26 = {p for (y, p), k in hon.items() if y == 2026 and "ALLNBA" in k}
for name in ["Cade Cunningham", "Luka Dončić", "Shai Gilgeous-Alexander", "Nikola Jokić", "Victor Wembanyama",
             "Jaylen Brown", "Jalen Brunson", "Kevin Durant", "Kawhi Leonard", "Donovan Mitchell",
             "Jalen Duren", "Chet Holmgren", "Jalen Johnson", "Tyrese Maxey", "Jamal Murray"]:
    p = pid_of(2026, name)
    if p and p not in have26: hon[(2026, p)].append("ALLNBA")
for name in ["Rudy Gobert", "Chet Holmgren", "Ausar Thompson", "Victor Wembanyama", "Derrick White",
             "Bam Adebayo", "OG Anunoby", "Scottie Barnes", "Dyson Daniels", "Cason Wallace"]:
    p = pid_of(2026, name)
    if p and "ALLDEF" not in hon[(2026, p)]: hon[(2026, p)].append("ALLDEF")

for line in open(os.path.join(H, "fmvp.txt")):
    if line.strip() and not line.startswith("#"):
        y, name = line.strip().split("|"); y = int(y)
        p = pid_of(y, name)
        if p: hon[(y, p)].append("FMVP")
        else: print("no Finals MVP match:", y, name)

# Scoring titles (Wikipedia, "List of National Basketball Association annual scoring leaders").
for line in open(os.path.join(H, "scoring_champs.txt")):
    if line.strip() and not line.startswith("#"):
        y, name = line.strip().split("|"); y = int(y)
        p = pid_of(y, name)
        if p: hon[(y, p)].append("SCORING")
        else: print("no scoring champ match:", y, name)

# Titles: rate2.py already put "Champion" on the right (final) team's players.
for r in s.itertuples():
    if isinstance(r.labels, str) and "Champion" in r.labels.split(", "):
        hon[(r.season, r.player_id)].append("TITLE")

career = pd.read_csv(os.path.join(D, "Player Career Info.csv")).drop_duplicates("player_id").set_index("player_id")
dr = pd.read_csv(os.path.join(D, "Draft Pick History.csv"))
# The BAA drafts (1947-49) count.
dr = dr[dr.lg.isin(["NBA", "BAA"])].sort_values("season").drop_duplicates("player_id").set_index("player_id")
draft = dr.season

# 50-40-90 seasons: 50% from the field, 40% from three, 90% at the line, on the league's
# minimums for those leaders (300 field goals, 55 threes, 125 free throws made).
tot = pd.read_csv(os.path.join(D, "Player Totals.csv"))
tot = tot[tot.team.str.match(r"^\dTM$|^TOT$", na=False) | ~tot.duplicated(["season", "lg", "player_id"], keep=False)]
club = set()
for r in tot.itertuples():
    try:
        if (r.fg_percent >= 0.5 and r.x3p_percent >= 0.4 and r.ft_percent >= 0.9
                and r.fg >= 300 and r.x3p >= 55 and r.ft >= 125):
            club.add((r.season, r.player_id))
    except TypeError:
        pass

# Players the game didn't have get ids from 1000 up, kept in new_ids.json so they never change.
NEW = os.path.join(H, "new_ids.json")
new_ids = json.load(open(NEW)) if os.path.exists(NEW) else {}
for pid in sorted(set(s.player_id) - set(game_of) - set(new_ids)):
    new_ids[pid] = 1000 + len(new_ids)
json.dump(new_ids, open(NEW, "w"))

# Accolades as of a season: the most notable counts so far.
LABEL = [("MVP", "MVP", "MVP"), ("TITLE", "Champion", "Champion"), ("FMVP", "Finals MVP", "Finals MVP"),
         ("DPOY", "DPOY", "DPOY"), ("SCORING", "Scoring Champ", "Scoring Champ"), ("ABA MVP", "ABA MVP", "ABA MVP"),
         ("ALLNBA", "All-NBA", "All-NBA"), ("ALLABA", "All-ABA", "All-ABA"), ("ROY", "Rookie of the Year", None), ("SMOY", "Sixth Man of the Year", "Sixth Man"),
         ("MIP", "Most Improved", None), ("ALLSTAR", "All-Star", "All-Star"), ("ALLDEF", "All-Defense", "All-Defense")]
def accolades(counts):
    out = []
    for key, one, many in LABEL:
        n = counts.get(key, 0)
        if n == 0: continue
        out.append(one if n == 1 or many is None else f"{n}x {many}")
        if len(out) == 3: break
    return out

# The season under way is only a few weeks old: its rating leans on last season's,
# more of this one's as his minutes add up (all of it by 2,000).
last = {(r.player_id, r.season): r.rating for r in s.itertuples()}
# The early league was small (8 to 11 teams before 1960) and its talent pool shallow: a
# season's ratings rank players against that season, so its best men would otherwise sit
# level with the best of a 30-team league. Take off up to 7 points, fading out by 1966.
def era_discount(season):
    return max(0, round((1966 - season) * 0.35))

# Seasons rated by hand, over the formula: (bbrefId, season) -> rating. Kept few, each with its reason.
RATING_OVERRIDES = {
    ("jordami01", 1992): 99,  # MVP, Finals MVP, scoring title: with 1991 and 1996, Jordan's three 99s
    ("jordami01", 1996): 99,  # 72-10, MVP, Finals MVP, scoring title
    ("oneilsh01", 2000): 99,  # MVP one vote short of unanimous, Finals MVP, scoring title
    ("birdla01", 1986): 99,  # third straight MVP, Finals MVP, 67-15 and 40-1 at home
    ("jamesle01", 2016): 99,  # Finals MVP from 3-1 down against 73 wins; the season's only 99
    ("chambwi01", 1967): 99,  # MVP, 68-13 champions that ended Boston's run
    ("olajuha01", 1994): 99,  # MVP, Defensive Player of the Year and Finals MVP in one season
    ("curryst01", 2016): 98,  # unanimous MVP, 73-9, 50-40-90; lost the Finals to LeBron's 99
    # Six more 99s, each the only one of its season (the locker's Galaxy jerseys come in eights):
    ("johnsma02", 1987): 99,  # MVP, Finals MVP, 65-17 champions
    ("russebi01", 1965): 99,  # MVP and champion, before there was a Finals MVP (as Wilt 1967)
    ("malonmo01", 1983): 98,  # MVP, Finals MVP, "fo', fo', fo'" champions; the 99s are all-time peaks
    ("ervinju01", 1976): 99,  # ABA MVP, Finals MVP, the last ABA title
    ("bryanko01", 2009): 99,  # champion and Finals MVP
    ("gilgesh01", 2025): 99,  # MVP, Finals MVP, scoring title
    ("antetgi01", 2021): 99,  # champion, Finals MVP, 50 in the clincher
    # Every MVP season is at least 95:
    ("barklch01", 1993): 95,
    ("malonka01", 1997): 95,
    ("iversal01", 2001): 95,
    ("nashst01", 2005): 95,
    ("rosede01", 2011): 95,
    ("embiijo01", 2023): 95,
}
# A 99 is the best season of its year: no two in the same season (tests/config/pools.test.ts).


def season_rating(r):
    if (r.player_id, r.season) in RATING_OVERRIDES: return RATING_OVERRIDES[(r.player_id, r.season)]
    if r.season != CURRENT or (r.player_id, CURRENT - 1) not in last: return int(r.rating) - era_discount(r.season)
    w = min(1.0, (r.mp if pd.notna(r.mp) else 0) / 2000)
    return int(round(w * r.rating + (1 - w) * last[(r.player_id, CURRENT - 1)]))

# Country: where Basketball-Reference says he was born (birth/foreign_born.json, from its
# birthplace pages; everyone else was born in the US), except where he plays for or is known
# as another country: American kids born on bases abroad, and nationals born elsewhere.
born = json.load(open(os.path.join(H, "birth", "foreign_born.json")))
born.pop("ewingpa02", None)  # Patrick Ewing Jr. was born in the US; his father in Jamaica
born.pop("tayloje01", None)  # the 1980s Jeff Taylor; Jeffery Taylor (tayloje03) is the Swede
NATIONALITY = {
    # Born abroad, American.
    **dict.fromkeys(["Kyrie Irving", "Dominique Wilkins", "Shawn Bradley", "Steve Kerr", "Ben Gordon", "Carlos Boozer",
                     "Kiki Vandeweghe", "Ernie Vandeweghe", "Mike Flynn", "Wally Szczerbiak", "Reggie Jackson", "Cam Thomas",
                     "Miles Simon", "Tom Meschery", "Xavier Henry", "Erik Murphy", "Cozell McQueen", "Jo Jo English",
                     "Duane Washington", "Duane Washington Jr.", "Donté Greene", "T.J. Leaf", "Joe Alexander",
                     "Ernie Grunfeld", "Rumeal Robinson", "Kenton Edelin", "Pete Cross", "John Brown", "Charlie Hoefer",
                     "Michael Stewart", "Anthony Randolph", "Jeff Taylor"], "USA"),
    # Born elsewhere, plays for (or is known as) this country.
    "Steve Nash": "Canada", "Tony Parker": "France", "Bojan Bogdanović": "Croatia", "Ivica Zubac": "Croatia",
    "Dragan Bender": "Croatia", "Damir Markota": "Croatia", "Zoran Planinić": "Croatia", "Karlo Matković": "Croatia",
    "Peja Stojaković": "Serbia", "Vladimir Radmanović": "Serbia", "Sasha Danilović": "Serbia", "Mile Ilić": "Serbia",
    "Nikola Jović": "Serbia", "Nikola Vučević": "Montenegro", "Enes Freedom": "Turkey", "Mirsad Türkcan": "Turkey",
    "Omer Yurtseven": "Turkey", "Yves Missi": "Cameroon", "Zaccharie Risacher": "France", "Luol Deng": "United Kingdom",
    "Ben Saraf": "Israel", "Domantas Sabonis": "Lithuania", "Sandro Mamukelashvili": "Georgia",
}
import unicodedata
_key = lambda n: "".join(c for c in unicodedata.normalize("NFD", n).encode("ascii", "ignore").decode().lower() if c.isalnum())
NATIONALITY = {_key(k): v for k, v in NATIONALITY.items()}
def country_of(pid, name):
    if pid == "tayloje03": return "Sweden"
    return NATIONALITY.get(_key(name)) or born.get(pid, "USA")

persons, versions = {}, []
for pid, rows in s.sort_values("season").groupby("player_id", sort=False):
    gp = players.get(game_of.get(pid, -1))
    c = career.loc[pid] if pid in career.index else None
    persons[pid] = {
        "id": game_of.get(pid) or new_ids[pid],
        "new": pid not in game_of,
        "pick": int(dr.loc[pid].overall_pick) if pid in dr.index and pd.notna(dr.loc[pid].overall_pick) else None,
        "round": int(dr.loc[pid]["round"]) if pid in dr.index and pd.notna(dr.loc[pid]["round"]) else None,
        "name": gp["name"] if gp else rows.player.iloc[-1],
        "draftYear": int(draft[pid]) if pid in draft.index else None,
        "hof": bool(c is not None and c.hof == True),
        # Went to an American college: almost always American (the game's own players keep their country).
        "usCollege": bool(c is not None and isinstance(c.colleges, str) and c.colleges.strip() != ""),
        "from": int(rows.season.min()), "to": int(rows.season.max()),
        "firstLg": rows.lg.iloc[0],
        "country": country_of(pid, rows.player.iloc[-1]),
        "height": int(c.ht_in_in) if c is not None and pd.notna(c.ht_in_in) else None,
    }
    counts = defaultdict(int)
    for r in rows.itertuples():
        for k in dict.fromkeys(hon.get((r.season, pid), [])): counts[k] += 1
        team_abbr = main_team.get((r.season, r.lg, pid), r.team)
        full = full_name.get((r.season, r.lg, team_abbr))
        versions.append({
            "p": pid, "s": int(r.season), "lg": r.lg,
            "team": nickname(full) if full else team_abbr, "abbr": team_abbr,
            # Every team he played for that season, most impact first (a team pool may want his stint there).
            "stints": [nickname(full_name.get((r.season, r.lg, t), t)) for t in stints.get((r.season, r.lg, pid), [team_abbr])],
            "pos": positions(r.season, r.lg, pid, r.pos),
            "r": season_rating(r), "partial": r.season == CURRENT, "g": int(r.g), "mp": int(r.mp) if pd.notna(r.mp) else 0, "rot": bool(r.rot),
            "acc": accolades(counts), "titles": counts.get("TITLE", 0),
            "labels": [l for l in (r.labels.split(", ") if isinstance(r.labels, str) else [])],
            # That season's honours: MVP, ABA MVP, DPOY, ROY, SMOY, MIP, ALLNBA, ALLABA, ALLDEF, ALLSTAR, FMVP, SCORING, TITLE; C504090.
            "hon": list(dict.fromkeys(hon.get((r.season, pid), []))) + (["C504090"] if (r.season, pid) in club else []),
        })

json.dump({"persons": persons, "versions": versions}, open(os.path.join(H, "versions.json"), "w"), ensure_ascii=False)
print(len(persons), "players,", len(versions), "versions,", sum(v["rot"] for v in versions), "rotation seasons")
print("unmapped teams:", sorted({v["team"] for v in versions if v["team"] == v["abbr"]}))
