import pandas as pd, json
adv=pd.read_csv("repo/Data/Advanced.csv")
adv=adv[~adv.team.str.match(r"^\dTM$",na=False) & adv.pos.notna()].copy()
adv["p1"]=adv.pos.str.split("-").str[0]
adv["mp"]=pd.to_numeric(adv.mp,errors="coerce").fillna(0)
pos=adv.groupby(["player_id","p1"]).mp.sum().reset_index().sort_values("mp",ascending=False).drop_duplicates("player_id").set_index("player_id").p1
c=pd.read_csv("career.csv"); c["pos"]=c.player_id.map(pos)
out={}
for p in ["PG","SG","SF","PF","C"]:
    d=c[c.pos==p]
    out[p]={"peak":[[r.player,round(r.peak,1)] for r in d.sort_values("peak",ascending=False).head(10).itertuples()],
            "work":[[r.player,int(round(r.work))] for r in d.sort_values("work",ascending=False).head(10).itertuples()]}
    print(p, "PEAK:", ", ".join(f"{i+1} {n}" for i,(n,v) in enumerate(out[p]["peak"])))
    print(p, "WORK:", ", ".join(f"{i+1} {n}" for i,(n,v) in enumerate(out[p]["work"])))
json.dump(out,open("positions.json","w"),ensure_ascii=False)
