"""Turn a run played by tools/play_run.ts into a game folder for the run templates: game.json, players.json
and video.js (window.V). usage (from the repo root):
  python3 video/tools/make_run.py <runs.json> <seed> <game folder> <overrides.json>
overrides.json holds the mode's words (no, name, song, tiles, hook, intro, win, recap) and per-stage extras
("stages": {"0": {"note": ...}})."""
import json, os, sys

runs, seed, out, ovp = sys.argv[1:5]
g = next(x for x in json.load(open(runs)) if x["seed"] == seed or x["seed"].endswith("-" + seed))
over = json.load(open(ovp))
os.makedirs(out, exist_ok=True)
json.dump(g, open(os.path.join(out, "game.json"), "w"), indent=1)
seen = {}
def add(p):
    if p and p["name"] not in seen:
        seen[p["name"]] = dict(name=p["name"], team=p["team"], year=p["season"], rating=p["rating"], pos=p["pos"])
LABEL = {"rookie": "Rookie", "pro": "Pro", "starter": "Starter", "all-star": "All-Star", "superstar": "All-NBA", "hall-of-fame": "Hall of Fame", "legend": "Legend"}
stages = []
for s in g["stages"]:
    for side in ("user", "cpu"):
        for e in s[side].values():
            add(e)
    for k in ("retired", "signed"):
        add(s.get(k))
    ro = lambda side: {k: (dict(name=e["name"], bid=e["paid"]) if e else None) for k, e in s[side].items()}
    stages.append(dict(label=s["label"], sub=(f"vs {s['opp']} · " if s.get("opp") else ("vs an " if LABEL.get(s['level'], 'x')[0] in "AEIOU" else "vs a ")) + f"{LABEL.get(s['level'], s['level'])} CPU", user=ro("user"), cpu=ro("cpu"), us=s["us"], cs=s["cs"],
                       games=s["games"], won=s["won"], retired=s.get("retired") and s["retired"]["name"], signed=s.get("signed") and s["signed"]["name"]))
json.dump({"dropChips": ["All-Star"], "maxChips": 2, "careerLine": False, "players": list(seen.values())}, open(os.path.join(out, "players.json"), "w"), indent=1)
if g["mode"] == "survivor":
    last = lambda n: n.split(" ")[-1]
    for st in stages:
        if st.get("retired"):
            st["note"] = f"{st['retired']} retires. {st['signed']} signs." if st.get("signed") else f"{st['retired']} retires."
if g["mode"] == "gauntlet":
    for i, st in enumerate(stages):
        st["label"] = f"Round {i + 1}"
keep = over.pop("keepStages", None)
if keep:
    stages = stages[:keep]
V = dict(stages=stages)
for k, v in over.items():
    if k == "stages":
        for i, ov in v.items():
            V["stages"][int(i)].update(ov)
    else:
        V[k] = v
open(os.path.join(out, "video.js"), "w").write(
    f"// Made by tools/make_run.py from game.json ({g['seed']}); edit overrides.json and rerun, not this file.\nwindow.V = {json.dumps(V, indent=1, ensure_ascii=False)};\n")
print(f"{out}: {len(stages)} stages, {len(seen)} players")
