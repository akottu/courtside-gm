"""Per season page: the players whose number is still open, as a WebFetch ask list."""
import json, os, sys
from collections import defaultdict
import pandas as pd
H = os.path.dirname(os.path.abspath(__file__))
a = json.load(open(os.path.join(H, "ambiguous.json")))
adv = pd.read_csv(os.path.join(H, "repo/Data/Advanced.csv"))
bb_name = dict(zip(adv.player_id, adv.player))
by = defaultdict(list)
for x in a["ambiguous"] + a["missing"]:
    pid = x["key"].split("@")[0]
    by[f"{x['lg']}_{x['season']}"].append(f"{bb_name.get(pid, x['name'])} ({x['team']})")
tag = sys.argv[1]
print("; ".join(sorted(set(by[tag]))))
