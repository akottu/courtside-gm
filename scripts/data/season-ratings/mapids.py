"""Match every players.json player to a Basketball-Reference id: name, then teams and decades to break ties."""
import json, re, unicodedata, pandas as pd
norm=lambda n:"".join(c for c in unicodedata.normalize("NFD",str(n)).encode("ascii","ignore").decode().lower() if c.isalpha())
import os
P=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../../src/content/players.json")))
adv=pd.read_csv("repo/Data/Advanced.csv"); adv=adv[~adv.team.str.match(r"^\dTM$",na=False)]
ab=pd.read_csv("repo/Data/Team Abbrev.csv")
nick={}  # team code by season -> nickname (last word(s) of the team name)
for r in ab.itertuples():
    nick[(r.season,r.abbreviation)]=r.team
ALIAS={"natearchibald":"tinyarchibald","pennyhardaway":"anferneehardaway","ronartest":"mettaworldpeace",
       "rashadlewis":"rashardlewis","redd":"michaelredd","patbeverley":"patrickbeverley","herbjones":"herbertjones",
       "perryjonesiii":"perryjones","marcusmorrissr":"marcusmorris","carltoncarrington":"bubcarrington",
      "darkomilicic":"darkomilicic"}
cands={}
for r in adv.itertuples():
    cands.setdefault(norm(r.player),{}).setdefault(r.player_id,[]).append((r.season,nick.get((r.season,r.team),r.team)))
out={}; problems=[]
for p in P:
    n=norm(p["name"]); n=ALIAS.get(n,n)
    c=cands.get(n)
    if not c: problems.append(("no match",p["name"])); continue
    if len(c)==1: out[p["id"]]=next(iter(c)); continue
    # tie: score by shared team nicknames and decades
    decs=set(re.findall(r"(\d{4})s",p["era"]))
    def score(rows):
        teams={t.split()[-1] for _,t in rows}
        ts=sum(1 for t in p["teams"] if t.split()[-1] in teams)
        ds=sum(1 for s,_ in rows if str((s-1)//10*10) in decs or str(s//10*10) in decs)
        return (ts, ds, len(rows))
    best=max(c, key=lambda k: score(c[k]))
    out[p["id"]]=best
    problems.append(("tie",p["name"],best,[k for k in c]))
# Ties the team check gets wrong (two players of the same name on a shared team).
OVERRIDE={"Cliff Robinson":"robincl02"}
for p in P:
    if p["name"] in OVERRIDE: out[p["id"]]=OVERRIDE[p["name"]]
json.dump(out,open("player_ids.json","w"))
print(len(out),"matched of",len(P))
for x in problems: print(x)
