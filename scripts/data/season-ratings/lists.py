"""
Career lists from the season ratings.
Peak: best five straight seasons played (20+ games; retirement gaps skipped), plus 0.25 per Finals MVP in that run.
Body of work: every season above 80 counts (rating - 80)^2, plus 80 per title, 40 per Finals MVP, 40 per MVP.
A title counts by the player's share of his champion (best player ~1) times how much he carried it:
1 + 0.08 x (his rating - best teammate's rating), between 0.6 and 1.4.
"""
import pandas as pd, numpy as np, sys
t=pd.read_csv("season_ratings2.csv"); t=t[t.season<=2026].copy(); t["labels"]=t["labels"].fillna("")
t["r"]=t.raw.clip(upper=100)
# Best teammate on the title team: from per-team rows of the same season.
team_rows=t[~t.team.str.match(r"^\dTM$", na=False)]
t=t.sort_values("r",ascending=False).drop_duplicates(["player_id","season"])
name=t.groupby("player_id").player.first()
champ=t[t.title>0]
carry={}
for r in champ.itertuples():
    # the champion is the team whose title credit he got: find teammates with title credit that season
    mates=t[(t.season==r.season)&(t.title>0)&(t.player_id!=r.player_id)&(t.lg==r.lg)]
    best=mates.r.max() if len(mates) else 80
    carry[(r.player_id,r.season)]=float(np.clip(1+0.08*(r.r-best),0.6,1.4))
t["carry"]=[carry.get((p,s),1.0) for p,s in zip(t.player_id,t.season)]
t["tshare"]=(t.title/4.0*3).clip(upper=1)
t["is_mvp"]=t.labels.str.split(", ").apply(lambda l:"MVP" in l)
t["is_fmvp"]=t.labels.str.contains("Finals MVP")
rows=[]
for pid,d in t.groupby("player_id"):
    d=d.sort_values("season"); p=d[d.g>=20]
    r=p.r.values; fm=p.is_fmvp.values
    if len(r)>=5:
        i=max(range(len(r)-4), key=lambda i: r[i:i+5].mean()+0.25*fm[i:i+5].sum())
        peak=r[i:i+5].mean()+0.25*fm[i:i+5].sum(); run=f"{p.season.values[i]}-{p.season.values[i+4]}"
    else:
        peak=r.mean() if len(r) else 0; run=""
    titles=float((d.tshare*d.carry).sum())
    work=float((((d.r-80).clip(lower=0))**2).sum()+80*titles+40*d.is_fmvp.sum()+40*d.is_mvp.sum())
    rows.append({"player_id":pid,"player":name[pid],"peak":peak,"run":run,"work":work,"titles":int((d.title>0).sum()),
                 "fmvp":int(d.is_fmvp.sum()),"mvp":int(d.is_mvp.sum()),"s85":int((d.r>=85).sum()),"s90":int((d.r>=90).sum())})
df=pd.DataFrame(rows)
# Consensus: published all-time lists, checked against the articles (lists/*.txt, source on top).
# A list's #1 is worth 1, its last place 1/N, absent 0; averaged over the lists.
import unicodedata, os, glob
norm=lambda n:"".join(c for c in unicodedata.normalize("NFD",str(n)).encode("ascii","ignore").decode().lower() if c.isalpha())
LDIR=os.path.join(os.path.dirname(os.path.abspath(__file__)),"lists")
LISTS=sorted(glob.glob(os.path.join(LDIR,"*.txt")))
cons={}
for path in LISTS:
    names=[norm(l) for l in open(path, encoding="utf-8") if l.strip() and not l.startswith("#")]
    N=len(names)
    for i,n in enumerate(names): cons[n]=cons.get(n,0)+(N-i)/N/len(LISTS)
df["consensus"]=[cons.get(norm(n),0.0) for n in df.player]
# All-time: a third each for peak (scaled 90 to the best), body of work and the published lists.
# Body of work enters as a square root: each extra great season still counts, but the longest careers
# don't run away with it.
df["alltime"]=(((df.peak-90)/(df.peak.max()-90)).clip(lower=0)+(df.work/df.work.max())**0.5+df.consensus/df.consensus.max())/3
df.to_csv("career.csv",index=False)
if len(sys.argv)>1:
    pk=df.sort_values("peak",ascending=False).reset_index(drop=True)
    print("PEAK:", ", ".join(f"{i+1} {r.player} {r.peak:.1f}" for i,r in pk.head(50).iterrows()))
    wk=df.sort_values("work",ascending=False).reset_index(drop=True)
    print("\nWORK:", ", ".join(f"{i+1} {r.player} {r.work:.0f}" for i,r in wk.head(50).iterrows()))
    at=df.sort_values("alltime",ascending=False).reset_index(drop=True)
    print("\nALL-TIME (thirds: peak, body of work, published lists):", ", ".join(f"{i+1} {r.player}" for i,r in at.head(30).iterrows()))
    for n in ["Kevin Durant","Kobe Bryant","Stephen Curry","James Harden","Chris Paul","Al Horford","Dirk Nowitzki","Michael Jordan","LeBron James"]:
        print(n, "work rank", int(wk.index[wk.player==n][0])+1, "peak rank", int(pk.index[pk.player==n][0])+1)
    c=t[t.title>0].sort_values("carry")
    print("carry examples:", [(r.player.split()[-1], int(r.season), round(r.carry,2)) for r in c[c.tshare>=0.8].itertuples()][:6], "...", [(r.player.split()[-1], int(r.season), round(r.carry,2)) for r in c[c.tshare>=0.8].itertuples()][-8:])
