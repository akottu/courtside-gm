import json, re, pandas as pd
P=json.load(open(__import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)), "../../../src/content/players.json"))); ids=json.load(open("player_ids.json"))
t=pd.read_csv("season_ratings2.csv"); t["labels"]=t["labels"].fillna("")
lab=t.assign(l=t["labels"].str.split(", ")).explode("l"); lab=lab[lab.l!=""]
aw=pd.read_csv("repo/Data/Player Award Shares.csv")
win=aw[aw.winner.astype(str).str.upper()=="TRUE"]
def counts(pid):
    l=lab[lab.player_id==pid].drop_duplicates(["season","l"]).l.value_counts()
    w=win[win.player_id==pid].award.value_counts()
    return {"MVP":int(l.get("MVP",0)),"Finals MVP":int(l.get("Finals MVP",0)),"Champion":int(l.get("Champion",0)),
            "All-Star":int(l.get("All-Star",0)),"DPOY":int(l.get("DPOY",0)),
            "ROY":int(w.get("nba roy",0)+w.get("aba roy",0)),"6MOY":int(w.get("nba smoy",0)),"MIP":int(w.get("nba mip",0))}
KEY=[("Finals MVP",r"finals mvp"),("MVP",r"^mvp$|^league mvp$|^aba mvp$"),("Champion",r"^champion$|^nba champ|^rings?$|^champion [(]"),("All-Star",r"^all-star$"),
     ("DPOY",r"defensive poy|dpoy|defensive player of the year"),("ROY",r"rookie of the year|^roy$"),("6MOY",r"6th man|sixth man|6moy"),("MIP",r"^mip$|most improved")]
bad=[]
for p in P:
    pid=ids.get(str(p["id"]))
    if not pid: continue
    c=counts(pid)
    for a in p["accolades"]:
        m=re.match(r"^(\d+)x\s+(.*)$",a.strip()); n=int(m.group(1)) if m else 1; label=(m.group(2) if m else a).strip().lower()
        for k,rx in KEY:
            if re.search(rx,label):
                if "candidate" in label or "award" in label and k=="6MOY" and n==1 and c[k]>=1: break
                if c[k]!=n: bad.append((p["id"],p["name"],a,k,c[k]))
                break
print(len(bad),"mismatches")
for b in bad: print(b)
