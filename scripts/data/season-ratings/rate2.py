"""
Season ratings, second pass.

Each player-season gets a score in box plus-minus units (points per 100 possessions):
  stats    shrunk box plus-minus, lightly blended with the seasons either side
  awards   MVP and DPOY voting, All-NBA voting, All-Defense, All-Star, Sixth Man
  playoffs playoff play vs. the regular season, how deep the run went, Finals MVP and
           the other series MVPs, and a share of a title

Then a rating by where the score ranks in its own season (ranks counted per team, so an
8-team league and a 30-team league line up): 88 = best player on an average team, 75 = the
worst starter, 50 = the end of a bench. Above the league's top five, how far a player stood
above that season's other stars decides 92 to 99.
"""
import os, sys, unicodedata, glob
import numpy as np
import pandas as pd

H = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(H, "repo/Data/")

P = dict(
    shrink_mp=600, prior_bpm=-2.0,
    onoff_weight=0.25, onoff_scale=0.6, onoff_shrink_mp=1500,
    def_share=0.35,
    quiet_cap=85, quiet_keep=0.3,
    aba_award=0.6,                    # ABA MVP, All-ABA and Playoffs MVP count for this share of the NBA's
    smooth=(0.1, 0.8, 0.1),
    mvp=3.5, dpoy=1.5, smoy=0.5,
    allnba_share=2.5,                 # x All-NBA vote share (1st team ~0.88 -> 2.2)
    allnba_team={"1st": 2.2, "2nd": 1.2, "3rd": 0.55},  # before voting records: the average share for that team
    alldef_share=1.0, alldef_team={"1st": 0.7, "2nd": 0.35},
    allstar=0.6,
    po_weight=0.6, po_shrink_mp=400, run_bonus=1.0,
    fmvp=3.0, aba_po_mvp=2.0, cf_mvp=0.0, cup_mvp=0.0,  # series MVPs that only exist since 2022/2024 would favor today's players
    title=4.0,                        # split among a champion's players by their share of its value
    ladder=[(1 / 6, 92), (1, 88), (2, 84), (3, 81), (4, 78), (5, 75), (6, 72), (7, 69), (8, 66),
            (10, 62), (13, 55), (15, 50)],
    top_a=33.5, top_b=18.5,  # a typical league top-five player lands at 92
    aba_discount={1968: 3.5, 1973: 3.0},  # the ABA was the weaker league; its players rank among the NBA's that season                        # rating points per "spread" above the league's top five
    floor=50, cap=99,
)


def norm(n):
    n = unicodedata.normalize("NFD", str(n)).encode("ascii", "ignore").decode().lower()
    return "".join(ch for ch in n if ch.isalpha() or ch == " ").strip()


adv = pd.read_csv(D + "Advanced.csv")
adv = adv[adv.lg.isin(["NBA", "ABA", "BAA"])].copy()
for c in ["bpm", "per", "ws_48", "mp", "g"]:
    adv[c] = pd.to_numeric(adv[c], errors="coerce")
adv["mp"] = adv.mp.fillna(adv.g * 30)  # minutes weren't kept before 1952
multi = adv.team.str.match(r"^\dTM$", na=False)
key = ["season", "player_id", "lg"]
traded = adv[multi].set_index(key).index
tot = pd.concat([adv[multi], adv[~multi & ~adv.set_index(key).index.isin(traded)]]).copy()

# Box plus-minus starts in 1974. Earlier: estimate from PER and WS/48, stretched back to BPM's spread.
fit = tot[(tot.season >= 1974) & tot.bpm.notna() & (tot.mp >= 500)]
X = np.c_[np.ones(len(fit)), fit.per, fit.ws_48]
w = np.sqrt(fit.mp.values)
coef, *_ = np.linalg.lstsq(X * w[:, None], fit.bpm.values * w, rcond=None)
fitted = X @ coef
mean_b = np.average(fit.bpm, weights=fit.mp)
r2 = 1 - np.average((fit.bpm - fitted) ** 2, weights=fit.mp) / np.average((fit.bpm - mean_b) ** 2, weights=fit.mp)
stretch = 1 / np.sqrt(r2)
est_bpm = lambda per, ws: mean_b + (coef[0] + coef[1] * per + coef[2] * ws - mean_b) * stretch
# Before 1974 the box score has no steals or blocks, so defense is nearly invisible. Credit each
# player with a share of his team's defense (points per 100 better than the league), weighted by
# position (centers anchor it) and normalized so the team's minutes-weighted credit adds up to
# `def_share` of its defensive edge. Win shares already see some of it, hence only a share.
ts_ = pd.read_csv(D + "Team Summaries.csv")
ts_ = ts_[ts_.team != "League Average"].copy()
ts_["lg_d"] = ts_.groupby(["season", "lg"]).d_rtg.transform("mean")
dedge = {(r.season, r.lg, r.abbreviation): r.lg_d - r.d_rtg for r in ts_.itertuples() if pd.notna(r.d_rtg)}
POSW = {"C": 1.6, "PF": 1.25, "SF": 1.0, "SG": 0.75, "PG": 0.7}
team_rows = adv[~multi & (adv.season < 1974)].copy()
team_rows["w"] = team_rows.pos.fillna("SF").str.split("-").str[0].map(POSW).fillna(1.0)
team_rows["mw"] = team_rows.groupby(["season", "lg", "team"]).apply(
    lambda g: pd.Series(np.average(g.w, weights=g.mp.clip(lower=1)), index=g.index)).reset_index(level=[0, 1, 2], drop=True)
team_rows["dcred"] = [P["def_share"] * dedge.get((r.season, r.lg, r.team), 0.0) * r.w / r.mw for r in team_rows.itertuples()]
# A traded player's season credit is his teams' credits, weighted by minutes.
dc = team_rows.groupby(["season", "lg", "player_id"]).apply(lambda g: np.average(g.dcred, weights=g.mp.clip(lower=1)))
dc_team = {(r.season, r.lg, r.player_id, r.team): r.dcred for r in team_rows.itertuples()}
# 1947-1951 kept no minutes, so no PER or WS/48 either. Estimate from win shares per game instead,
# fitted on 1952-1965 (the closest seasons that have both), stretched the same way.
for df in (tot, adv):
    df["ws"] = pd.to_numeric(df.ws, errors="coerce")
early_fit = tot[(tot.season.between(1952, 1965)) & (tot.g >= 40)].copy()
early_fit["wpg"] = early_fit.ws / early_fit.g
early_y = est_bpm(early_fit.per, early_fit.ws_48)
ec, *_ = np.linalg.lstsq(np.c_[np.ones(len(early_fit)), early_fit.wpg], early_y.values, rcond=None)
early_r2 = 1 - np.mean((early_y - (ec[0] + ec[1] * early_fit.wpg)) ** 2) / np.var(early_y)
est_early = lambda ws, g: early_y.mean() + (ec[0] + ec[1] * ws / g - early_y.mean()) / np.sqrt(early_r2)
for df in (tot, adv):
    pre = df.per.isna() & df.ws.notna() & (df.g > 0)
    df.loc[pre, "bpm"] = est_early(df.loc[pre, "ws"], df.loc[pre, "g"])
    df["bpm_x"] = df.bpm.where(df.bpm.notna(), est_bpm(df.per, df.ws_48))
    df["dcred"] = [dc_team.get((s, l, p, t), dc.get((s, l, p), 0.0)) if s < 1974 else 0.0
                   for s, l, p, t in zip(df.season, df.lg, df.player_id, df.team)]
    df["bpm_x"] = df.bpm_x + df.dcred
    df.dropna(subset=["bpm_x"], inplace=True)
    df["impact"] = (df.bpm_x * df.mp + P["prior_bpm"] * P["shrink_mp"]) / (df.mp + P["shrink_mp"])

# From 1997 Basketball-Reference has on/off: how much better the team was with him on the floor.
# It sees what the box score can't (gravity, spacing, defense), but it's noisy, so it is shrunk hard
# and blended in at a quarter weight. Seasons are rated against their own season, so this doesn't
# lift the modern era as a whole; it only reorders players within a season.
pbp = pd.read_csv(D + "Player Play By Play.csv")
pbp = pbp[pbp.lg == "NBA"]
pmulti = pbp.team.str.match(r"^\dTM$", na=False)
ptraded = set(zip(pbp[pmulti].season, pbp[pmulti].player_id))
pbp = pbp[pmulti | ~pd.Series([k in ptraded for k in zip(pbp.season, pbp.player_id)], index=pbp.index)]
onoff = {(r.season, r.player_id): (float(r.net_plus_minus_per_100_poss), float(r.mp)) for r in pbp.itertuples()
         if pd.notna(r.net_plus_minus_per_100_poss)}
def blend(r):
    v = onoff.get((r.season, r.player_id))
    if v is None: return r.impact
    net, mp = v
    oo = P["onoff_scale"] * net * mp / (mp + P["onoff_shrink_mp"])
    return (1 - P["onoff_weight"]) * r.impact + P["onoff_weight"] * oo
tot["impact_box"] = tot.impact
tot["impact"] = [blend(r) for r in tot.itertuples()]
tot = tot.sort_values(["player_id", "season"]).reset_index(drop=True)
by = {(r.player_id, r.season): r.impact for r in tot.itertuples()}
a, b, c = P["smooth"]
sm = []
for r in tot.itertuples():
    prev, nxt = by.get((r.player_id, r.season - 1)), by.get((r.player_id, r.season + 1))
    ws_, v = b, b * r.impact
    if prev is not None: ws_ += a; v += a * prev
    if nxt is not None: ws_ += c; v += c * nxt
    sm.append(v / ws_)
tot["stats"] = sm

# ---------- awards ----------
ids = {}
for r in adv.itertuples():
    ids.setdefault((r.season, norm(r.player)), r.player_id)
pid_of = lambda season, name: ids.get((season, norm(name)))
award = {}
add = lambda k, v: award.__setitem__(k, award.get(k, 0.0) + v)
recog = {}  # recognition by peers and voters: MVP and DPOY votes, All-NBA, All-Defense, All-Star


def radd(k, v):
    add(k, v)
    recog[k] = recog.get(k, 0.0) + v
detail = {}  # per player-season: list of labels, for the page
note = lambda k, s: detail.setdefault(k, []).append(s)

aw = pd.read_csv(D + "Player Award Shares.csv")
aw["share"] = pd.to_numeric(aw.share, errors="coerce").fillna(0)
for r in aw.itertuples():
    k = (r.season, r.player_id)
    if r.award in ("nba mvp", "aba mvp"):
        radd(k, P["mvp"] * r.share * (P["aba_award"] if r.award == "aba mvp" else 1))
        if r.winner in (True, "TRUE"): note(k, "MVP")
    elif r.award == "nba dpoy":
        radd(k, P["dpoy"] * r.share)
        if r.winner in (True, "TRUE"): note(k, "DPOY")
    elif r.award == "nba smoy":
        add(k, P["smoy"] * r.share)

vote = pd.read_csv(D + "End of Season Teams (Voting).csv")
vote = vote[vote.share.notna()]  # some 1970s rows have no vote share: those fall back to the team placement below
voted = set(zip(vote.season, vote.player_id, vote.type))
for r in vote.itertuples():
    k = (r.season, r.player_id)
    if r.type == "all_nba":
        radd(k, P["allnba_share"] * r.share)
    elif r.type == "all_defense":
        radd(k, P["alldef_share"] * r.share)
teams = pd.read_csv(D + "End of Season Teams.csv")
for r in teams.itertuples():
    k = (r.season, r.player_id)
    if r.type in ("All-NBA", "All-ABA", "All-BAA"):
        note(k, f"All-{'NBA' if r.type == 'All-NBA' else r.type[4:]} {r.number_tm}")
        if (r.season, r.player_id, "all_nba") not in voted:
            radd(k, P["allnba_team"].get(r.number_tm, 0) * (P["aba_award"] if r.type == "All-ABA" else 1))
    elif r.type == "All-Defense":
        note(k, f"All-Defense {r.number_tm}")
        if (r.season, r.player_id, "all_defense") not in voted:
            radd(k, P["alldef_team"].get(r.number_tm, 0))
star = pd.read_csv(D + "All-Star Selections.csv")
for r in star.drop_duplicates(["season", "player_id"]).itertuples():
    radd((r.season, r.player_id), P["allstar"]); note((r.season, r.player_id), "All-Star")

# 2025-26 awards (not in the dataset yet), from Basketball-Reference's 2026 awards page.
for line in open(os.path.join(H, "extra_awards.txt")):
    if line.startswith("#") or not line.strip(): continue
    y, kind, name, val = line.strip().split("|"); y = int(y)
    pid = pid_of(y, name)
    if not pid: print("unmatched 2026 award:", name); continue
    k = (y, pid)
    if kind == "MVP": radd(k, P["mvp"] * float(val)); (note(k, "MVP") if float(val) > 0.9 else None)
    elif kind == "ALLNBA": radd(k, P["allnba_share"] * float(val))
    elif kind == "ALLNBA_TEAM": note(k, f"All-NBA {val}")
    elif kind == "ALLDEF_TEAM": radd(k, P["alldef_team"][val]); note(k, f"All-Defense {val}")
    elif kind == "DPOY": radd(k, P["dpoy"] * float(val)); note(k, "DPOY")

# Finals MVP and the other series MVPs.
for line in open(os.path.join(H, "fmvp.txt")):
    y, name = line.strip().split("|"); y = int(y)
    pid = pid_of(y, name)
    if pid: add((y, pid), P["fmvp"]); note((y, pid), "Finals MVP")
    else: print("unmatched Finals MVP:", y, name)
for line in open(os.path.join(H, "other_mvps.txt")):
    if line.startswith("#") or not line.strip(): continue
    y, kind, name = line.strip().split("|"); y = int(y)
    pid = pid_of(y, name)
    if not pid: print("unmatched", kind, y, name); continue
    add((y, pid), P[{"ABA_PO_MVP": "aba_po_mvp", "CF_MVP": "cf_mvp", "CUP_MVP": "cup_mvp"}[kind]] * (P["aba_award"] if kind == "ABA_PO_MVP" else 1))
    note((y, pid), {"ABA_PO_MVP": "ABA Playoffs MVP", "CF_MVP": "Conf. Finals MVP", "CUP_MVP": "NBA Cup MVP"}[kind])

tot["awards"] = [award.get((s, p), 0.0) for s, p in zip(tot.season, tot.player_id)]

# ---------- playoffs ----------
po = []
f = pd.read_csv(os.path.join(H, "538/nba-data-historical.csv"))
rs = f[f.type == "RS"].merge(tot[["season", "player_id", "bpm_x"]], left_on=["year_id", "player_id"], right_on=["season", "player_id"])
rs = rs[rs.Min >= 500]
wr = np.sqrt(rs.Min.values)
rc, *_ = np.linalg.lstsq(np.c_[np.ones(len(rs)), rs["Raptor+/-"]] * wr[:, None], rs.bpm_x.values * wr, rcond=None)
for r in f[f.type == "PO"].itertuples():
    po.append((r.year_id, r.player_id, float(r.Min), rc[0] + rc[1] * float(r._22)))
for path in glob.glob(os.path.join(H, "po/*.txt")):
    lg, yr = os.path.basename(path)[:-4].split("_"); yr = int(yr)
    if lg == "NBA" and 1977 <= yr <= 2020: continue
    for line in open(path):
        parts = line.strip().split("|")
        if len(parts) < 4: continue
        try:
            if yr >= 2021: name, mp, bpm = parts[0], float(parts[2]), float(parts[4])
            else:
                name, mp, per, ws = parts[0], float(parts[2]), float(parts[3]), float(parts[4])
                bpm = float(parts[5]) if len(parts) > 5 and parts[5] else est_bpm(per, ws)
        except ValueError:
            continue
        pid = pid_of(yr, name.replace("*", ""))
        if pid: po.append((yr, pid, mp, bpm))
po = pd.DataFrame(po, columns=["season", "player_id", "po_mp", "po_bpm"]).groupby(["season", "player_id"]).agg(
    po_mp=("po_mp", "sum"), po_bpm=("po_bpm", "mean")).reset_index()
tot = tot.merge(po, on=["season", "player_id"], how="left")
tot["po_mp"] = tot.po_mp.fillna(0)
shr = (tot.po_bpm.fillna(0) * tot.po_mp + tot.impact * P["po_shrink_mp"]) / (tot.po_mp + P["po_shrink_mp"])
tot["playoffs"] = np.where(tot.po_mp > 0, P["po_weight"] * (shr - tot.impact), 0.0) + P["run_bonus"] * ((tot.po_mp - 200) / 600).clip(0, 1)

# A title, split among the champion's players by their share of its value (minutes x impact above replacement).
ts = pd.read_csv(D + "Team Summaries.csv")
ts["name"] = ts.team.str.replace("*", "", regex=False).str.strip()
champ = {}
for line in open(os.path.join(H, "champions.txt")):
    lg, y, n = line.strip().split("|"); y = int(y)
    champ[(y, lg)] = ts[(ts.season == y) & (ts.lg == lg) & (ts.name == n)].abbreviation.iloc[0]
rows = adv[~multi].copy()
rows["value"] = ((rows.impact + 2).clip(lower=0)) * rows.mp
# A player traded during the season finished it with the last team listed (rows are in order). Only
# the team he finished with counts: traded away from a champion before the title, no ring.
final_team = rows.reset_index().sort_values("index").groupby(["season", "lg", "player_id"]).team.last()
rows = rows[[final_team.get((s, l, p)) == t for s, l, p, t in zip(rows.season, rows.lg, rows.player_id, rows.team)]]
tc = {}
for (y, lg), ab in champ.items():
    g = rows[(rows.season == y) & (rows.lg == lg) & (rows.team == ab)]
    tot_v = g.value.sum()
    for r in g.itertuples():
        if tot_v > 0:
            tc[(y, r.player_id)] = P["title"] * r.value / tot_v
        note((y, r.player_id), "Champion")
tot["title"] = [tc.get((s, p), 0.0) for s, p in zip(tot.season, tot.player_id)]
tot["playoffs"] += tot.title
tot["score"] = tot.stats + tot.awards + tot.playoffs

# ---------- rating: rank within the season ----------
nteams = adv[~multi].groupby(["season", "lg"]).team.nunique()
lad_q = np.array([q for q, _ in P["ladder"]]); lad_r = np.array([r for _, r in P["ladder"]])
tot["raw"] = np.nan
spreads = {}
# ABA players are ranked inside the NBA season (after a discount), not in a league of their own.
disc = lambda y: P["aba_discount"][1973] if y >= 1973 else P["aba_discount"][1968]
# A role player's per-possession numbers don't hold up over a starter's minutes, so rank by value
# scaled for playing time: (score above replacement) x (minutes a game / 32) ^ 0.6, capped at 1.
mpg = (tot.mp / tot.g.clip(lower=1)).fillna(0)
tot["role"] = (mpg / 32).clip(upper=1) ** 0.6
tot["score_adj"] = (tot.score + 2) * tot.role - 2
# Placing players on the ladder uses only 40% of the playoff and title credit: a role player on a
# champion shouldn't jump from 84 to 90 on a deep run. Stars' margins (above 88) use all of it.
tot["score_place"] = (tot.score - 0.6 * tot.playoffs + 2) * tot.role - 2
tot["rank_lg"] = np.where(tot.lg == "ABA", "NBA", tot.lg)
aba_off = np.array([disc(y) for y in tot.season])
tot["rank_score"] = np.where(tot.lg == "ABA", tot.score_adj - aba_off, tot.score_adj)
tot["place_score"] = np.where(tot.lg == "ABA", tot.score_place - aba_off, tot.score_place)
for (season, lg), g0 in tot.groupby(["season", "rank_lg"]):
    n = int(nteams.get((season, lg), 10))
    native = g0[g0.lg == lg].sort_values("score_place", ascending=False)
    qn = (np.arange(len(native)) + 0.5) / n
    sn = native.score_place.values
    sa = np.sort(native.score_adj.values)[::-1]
    at = lambda qq: np.interp(qq, qn, sa)   # margins for stars are measured on the full score
    s_top5, s_best = at(1 / 6), at(1.0)
    rot = sa[: int(8 * n)]                       # the season's rotation players
    spreads[(season, lg)] = (float(np.std(rot)), s_top5, s_best)
    # Everyone (ABA included) gets the NBA rank their discounted score would have had.
    for idx, sc in zip(g0.index, g0.place_score):
        tot.loc[idx, "q"] = (np.searchsorted(-sn, -sc, side="left") + 0.5) / n
tot["s_top5"] = [spreads[(s, l)][1] for s, l in zip(tot.season, tot.rank_lg)]
tot["s_best"] = [spreads[(s, l)][2] for s, l in zip(tot.season, tot.rank_lg)]
# The spread used above the top five is smoothed over nearby seasons so one odd year doesn't swing it.
sp = pd.Series({k: v[0] for k, v in spreads.items()})
smooth_sp = {}
for (season, lg) in sp.index:
    near = [sp[(y, lg)] for y in range(season - 3, season + 4) if (y, lg) in sp.index]
    smooth_sp[(season, lg)] = float(np.median(near))
# Before 1974 box plus-minus is an estimate, and its errors widen the spread on their own. Use the
# 1974-1990 typical spread for those seasons instead, so old stars aren't divided by estimation noise.
early = float(np.median([v for (y, l), v in smooth_sp.items() if l == "NBA" and 1974 <= y <= 1990]))
tot["spread"] = [early if s < 1974 else smooth_sp[(s, l)] for s, l in zip(tot.season, tot.rank_lg)]
below = np.interp(tot.q, lad_q, lad_r, left=92, right=P["floor"])
# Stars (better than the best player on an average team): how far above that player, measured in
# that era's spread of rotation players (so big-number eras don't get a free boost). Judged by
# margin, not rank, so a 9-team league's stars aren't squeezed because there were fewer of them.
x = (tot.rank_score - tot.s_best) / tot.spread
# Bends a little at the very top, so only the handful of most dominant seasons ever reach 99.
above = 88 + P["top_a"] * (1 - np.exp(-x / P["top_b"]))
tot["raw"] = np.where(tot.q < 1, np.maximum(above, np.minimum(below, 88)), below)
# A season nobody recognized (no All-Star, All-NBA, All-Defense, MVP or DPOY votes) bends toward 85:
# box plus-minus can make an efficient role player look like a top-25 player. Before 1951 there
# was no All-Star Game, so those seasons are left alone.
tot["recog"] = [recog.get((s, p), 0.0) for s, p in zip(tot.season, tot.player_id)]
quiet = (tot.recog <= 0) & (tot.season >= 1951) & (tot.raw > P["quiet_cap"])
tot.loc[quiet, "raw"] = P["quiet_cap"] + (tot.loc[quiet, "raw"] - P["quiet_cap"]) * P["quiet_keep"]
tot["rating"] = tot.raw.clip(P["floor"], P["cap"]).round().astype(int)
tot["labels"] = [", ".join(dict.fromkeys(detail.get((s, p), []))) for s, p in zip(tot.season, tot.player_id)]
tot.to_csv(os.path.join(H, "season_ratings2.csv"), index=False)

if __name__ == "__main__":
    print("estimate stretch", round(stretch, 3), "raptor map", rc.round(3))
    cols = ["season", "player", "team", "bpm_x", "stats", "awards", "playoffs", "score", "raw"]
    print(tot.sort_values("raw", ascending=False).head(40)[cols].round(2).to_string())
