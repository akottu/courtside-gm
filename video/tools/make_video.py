"""Turn a game played by tools/play_mode.ts into a trailer's game folder: game.json (the game as played),
players.json (for tools/make_players.tsx) and video.js (window.V, what the auction templates show).
usage (from the repo root): python3 video/tools/make_video.py <sims.json> <seed> <game folder> [overrides.json]
The mode's words (its number in the posting order, its song, its title tiles, its hook) are in MODES below;
overrides.json, if given, is merged over the generated V (lines on rounds by index, the recap, anything)."""
import json, os, sys

MODES = {
    "blacktop": dict(no=3, name="Blacktop", song="what-you-gonna-be", short_song="what-you-gonna-be",
        tiles=[["Teams", "3 on 3"], ["Budget", "$15 each"], ["Pool", "6 players"], ["Game", "To 21"]],
        hook=dict(big="3 on 3", line="$15 each. Six players. One game to 21.")),
    "xfactor": dict(no=7, name="X-Factor", song="ruthless",
        tiles=[["Every player", "A trait"], ["Buffs", "+ power", "#34d399"], ["Nerfs", "− power", "#f87171"], ["Series", "Best of 7"]],
        hook=dict(big="Every player has a trait", size=150, line="It might win you a game. It might lose you one.")),
    "nomination": dict(no=9, name="Nomination", song="statement",
        tiles=[["You pick", "Who's up"], ["Then", "Bid blind"], ["Budget", "$25"], ["Series", "Best of 7"]],
        hook=dict(big="You pick who's up", size=180, line="Bait them into overspending. Then grab who you want.")),
    "bidding-war": dict(no=11, name="Bidding War", song="retribution", show="rising",
        tiles=[["Bids", "Open"], ["Raises", "$1 at a time"], ["Budget", "$25"], ["Series", "Best of 7"]],
        hook=dict(big="No blind bids", size=220, line="Raise a dollar at a time until someone blinks.")),
    "package-deal": dict(no=13, name="Package Deal", song="thats-what-it-takes",
        tiles=[["Players", "In pairs"], ["One bid", "Buys both"], ["Your six", "Best 5 play"], ["Series", "Best of 7"]],
        hook=dict(big="Two for one", size=240, line="Every bid buys a pair. Your worst one sits.")),
    "second-price": dict(no=16, name="Second Price", song="take-me-back", show="second",
        tiles=[["Top bid", "Wins"], ["But pays", "Their bid", "#34d399"], ["Budget", "$25"], ["Series", "Best of 7"]],
        hook=dict(big="Win at their price", size=200, line="The top bid wins. It pays what the other side bid.")),
    "falling-price": dict(no=19, name="Falling Price", song="losing-my-mind", show="falling",
        tiles=[["Price", "Ticks down"], ["First grab", "Wins him"], ["Budget", "$25"], ["Series", "Best of 7"]],
        hook=dict(big="The price is falling", size=180, line="First to grab him gets him. Wait too long and he's gone.")),
    "one-man-show": dict(no=20, name="One-Man Show", song="locked-in",
        tiles=[["Your best", "Counts ×2", "#fbbf24"], ["The rest", "Count ×½"], ["Budget", "$25"], ["Series", "Best of 7"]],
        hook=dict(big="One star. Four helpers.", size=170, line="Your best player counts double. Everyone else counts half.")),
    "stock-market": dict(no=33, name="Stock Market", song="changing",
        tiles=[["Ratings", "Move", "#34d399"], ["After", "Every sale"], ["Budget", "$25"], ["Series", "Closing ratings"]],
        hook=dict(big="Buy low. Close high.", size=200, line="After every sale, ratings move. The series plays the closing bell.")),
    "steal": dict(no=25, name="Steal", song="addict",
        tiles=[["Twice a draft", "Steal"], ["Take a player", "They just won"], ["He's free", "Their money's gone", "#f87171"], ["Series", "Best of 7"]],
        hook=dict(big="Take what they won", size=200, line="Twice a draft, take a player they just won. Free. Their money's gone.")),
    "downhill": dict(no=26, name="Downhill", song="dreaming-on",
        tiles=[["Every bid", "Lower", "#f87171"], ["Than your", "Last one"], ["Budget", "$25"], ["Series", "Best of 7"]],
        hook=dict(big="Only downhill", size=220, line="Every bid has to be lower than your last one. Spend big early, or wait.")),
    "give-and-take": dict(no=28, name="Give and Take", song="winning", pairChip="Winner takes the better one",
        tiles=[["Five pairs", "One a position"], ["Win the bid", "The better one"], ["They get", "The other"], ["Series", "Best of 7"]],
        hook=dict(big="Win one, give one", size=200, line="Five pairs. Win the bid and take the better player. They get the other.")),
    "locker-room": dict(no=30, name="Locker Room", song="something-you-could-never-own",
        tiles=[["Duos, rings", "Add power", "#34d399"], ["Rivals, eras", "Add power"], ["Too many stars", "Cost it", "#f87171"], ["Series", "Best of 7"]],
        hook=dict(big="Chemistry counts", size=200, line="Duos, rivals, rings and bargains add power. Too many stars cost it.")),
    "pick-auction": dict(no=31, name="Pick Auction", song="till-im-on-top",
        tiles=[["Bid for", "The pick"], ["Not", "A player"], ["Winner takes", "Anyone left", "#fbbf24"], ["Series", "Best of 7"]],
        hook=dict(big="Bid on the pick", size=200, line="Win the bid, then take anyone left on the board.")),
    # The challenges: a Standard draft (or the week's mode) framed by its board.
    "daily": dict(no=5, name="Daily Draft", song="believe",
        tiles=[["New pool", "Every day"], ["Same for", "Everyone"], ["Your best", "Counts"], ["1st place", "1,000 coins", "#fbbf24"]],
        hook=dict(big="Today's pool", size=240, line="One themed pool, the same for everyone. Midnight, it's gone.")),
    "weekly": dict(no=12, name="Weekly Challenge", song="believe",
        tiles=[["Stars only", "80+"], ["Same CPU", "All week"], ["Tries", "Unlimited"], ["1st place", "5,000 coins", "#fbbf24"]],
        hook=dict(big="One draft. All week.", size=200, line="Stars only, the same CPU for everyone. Your best try counts.")),
    "mode-week": dict(no=21, name="Mode of the Week", song="believe",
        tiles=[["One mode", "All week"], ["Same CPU", "Everyone"], ["Ranked try", "Once a day"], ["1st place", "10,000 coins", "#fbbf24"]],
        hook=dict(big="This week: Downhill", size=200, line="Every bid has to be lower than your last.")),
    "luxury-tax": dict(no=23, name="Luxury Tax", song="not-a-christmas-song",
        tiles=[["Spend to", "$50"], ["Past $25", "Taxed", "#f87171"], ["Tax", "Costs power"], ["Series", "Best of 7"]],
        hook=dict(big="Spend past the cap", size=200, line="Go up to $50. Every dollar over $25 costs power.")),
}

TRAITS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "traits.json")))
sims, seed, out = sys.argv[1], sys.argv[2], sys.argv[3]
over = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else {}
g = next(x for x in json.load(open(sims)) if x["seed"] == seed or x["seed"].endswith("-" + seed))
M = MODES[sys.argv[5] if len(sys.argv) > 5 else g["mode"]]
os.makedirs(out, exist_ok=True)
json.dump(g, open(os.path.join(out, "game.json"), "w"), indent=1)

last = lambda n: n.split(" ")[-1] if not n.endswith(("Jr.", "III", "II")) else n.split(" ")[-2]
budget = {"luxury-tax": 50, "blacktop": 15}.get(g["mode"], 25)

# The players on screen: every round's, the pairs', and both rosters.
seen = {}
def add(p):
    if p and p["name"] not in seen:
        seen[p["name"]] = dict(name=p["name"], team=p["team"], year=p["season"], rating=p["rating"], pos=p["pos"])
for r in g["rounds"]:
    if not r.get("pair"):
        add(r)
    for q in r.get("pair", []):
        add(q)
for side in ("user", "cpu"):
    for e in g[side].values():
        add(e)
json.dump({"dropChips": ["All-Star"], "maxChips": 2, "careerLine": False, "players": list(seen.values())}, open(os.path.join(out, "players.json"), "w"), indent=1)

rounds = []
for i, r in enumerate(g["rounds"]):
    you = "Pass" if r["userPassed"] else f"${r['userBid']}"
    them = "Pass" if r["cpuPassed"] else f"${r['cpuBid']}"
    w = r["winner"]
    kind = "tie" if w is None else "lost" if w == "cpu" else "steal" if (r["cpuPassed"] or r["cpuBid"] == 0) else "won"
    if g["mode"] in ("falling-price", "bidding-war") and kind == "steal" and r["paid"] > 1:
        kind = "won"  # nobody bids against a grab or a raise that ends it: only a cheap one is a steal
    x = dict(name=r["name"], kind=kind, you=you, them=them, paid=r["paid"])
    if r.get("pair"):
        x["pair"] = [q["name"] for q in r["pair"]]
        x["lands"] = x["pair"]
    if r.get("trait"):
        x["trait"] = r["trait"]
    for k in ("stolenBy", "youGets", "themGets"):
        if r.get(k):
            x[k] = r[k]
    if g["mode"] == "steal" and kind == "steal":
        x["stamp"] = ["Won", "#fbbf24"]  # "Steal" means a theft in this mode
    if r.get("ticks"):
        x["ticks"] = r["ticks"]
    if r.get("nominatedBy"):
        x["nominatedBy"] = r["nominatedBy"]
    if r.get("pickedBy"):
        x["pickedBy"] = r["pickedBy"]
        if r.get("pickTie"):
            x["pickTie"] = True
    if g["mode"] == "locker-room" and w:
        # What he adds to the winner's locker room: "Ring culture +0.8", "Too many cooks −1.0".
        adds = r.get("adds", {}).get("you" if w == "user" else "them", [])
        x["tags"] = [dict(text=f"{a['label'].split(':')[0]} {'+' if a['power'] >= 0 else '−'}{abs(a['power']):.1f}", good=a["power"] >= 0) for a in adds]
    if g["mode"] == "second-price" and w:
        x["pays"] = r["paid"]
        # The winner bid more than he pays: show his own bid, then the price.
    if g["mode"] == "bidding-war":
        steps, price = [], 0
        for s in r.get("raises", []):
            if s in ("you", "them"):
                price += 1
                steps.append(dict(side=s, price=price))
        x["steps"] = steps or [dict(side="you", price=0)]
        x["you"] = f"${r['paid']}" if w == "user" else you
        x["them"] = f"${r['paid']}" if w == "cpu" else them
    if g["mode"] == "falling-price":
        op = r.get("open", 15)
        x["open"] = op
        x["steps"] = [dict(side=None, price=p) for p in range(op, r["paid"] - 1, -1)] if w else [dict(side=None, price=p) for p in range(op, -1, -1)]
    big = r["rating"] >= 97 or r["paid"] >= 9 or (kind == "steal" and r["rating"] >= 93)
    x["key"] = big
    if kind == "won" and r["rating"] >= 95 and r["paid"] <= 6:
        x["line"] = f"{last(r['name'])}. For ${r['paid']}."
    elif kind == "steal" and r["rating"] >= 92:
        x["line"] = f"{last(r['name'])}, and they didn't even bid."
    elif kind == "lost" and r["paid"] >= 10:
        x["line"] = f"They spend ${r['paid']} on one player."
    elif kind == "won" and w and not r["cpuPassed"] and r["userBid"] - r["cpuBid"] == 1:
        x["line"] = "By one dollar."
    rounds.append(x)
# Keep the key rounds to the biggest four.
keys = sorted([i for i, x in enumerate(rounds) if x["key"]], key=lambda i: -(g["rounds"][i]["rating"] + g["rounds"][i]["paid"]))
for i in keys[4:]:
    rounds[i]["key"] = False

roster = lambda side: {k: (dict(name=e["name"], bid=e["paid"], **({"star": "×2"} if e.get("star") else {}), **({"rating": e["rating"]} if g["mode"] == "stock-market" else {})) if e else None) for k, e in g[side].items()}
user, cpu = roster("user"), roster("cpu")
if g["mode"] == "one-man-show":
    for r in (user, cpu):
        for e in r.values():
            if e and "star" not in e:
                e["star"] = "×½"
if g["mode"] == "luxury-tax":
    pass

games = [[x["userScore"], x["cpuScore"]] for x in g["s"]["games"]]
notes = None
if g["s"].get("xfactor"):
    notes = []
    for ev in g["s"]["xfactor"]:
        live = [e for e in ev if not e.get("cancelled")]
        mine = [e for e in live if e["side"] == "user"]
        e = (mine or live or [None])[0]
        tn = TRAITS.get(e["trait"], {}).get("name", e["trait"]) if e else ""
        te = TRAITS.get(e["trait"], {}).get("emoji", "") if e else ""
        notes.append(None if not e else dict(good=e["side"] == "user", text=f"{te} {last(e['player'])}: {tn}<br>{e['effect']}"))
w, l = g["s"]["userWins"], g["s"]["cpuWins"]
best = max((e for e in g["user"].values() if e), key=lambda e: e["rating"])
spent = lambda side: sum(e["paid"] for e in g[side].values() if e)
power = [round(g["us"], 1), round(g["cs"], 1)]
V = dict(
    no=M["no"], name=M["name"], song=M["song"], **({"pairChip": M["pairChip"]} if M.get("pairChip") else {}), tiles=M["tiles"], hook=M["hook"], show=M.get("show", "sealed"),
    budgets=[budget, budget], rounds=rounds, user=user, cpu=cpu, power=power,
    lineup=dict(header="The underdogs" if power[0] < power[1] else "On paper: yours", line=None),
    series=dict(type="to21" if g["mode"] == "blacktop" else "bo7", games=games, notes=notes),
    win=dict(title="You win" if g["mode"] == "blacktop" else "You win<br>the series", stamp=f"{games[0][0]}–{games[0][1]}" if g["mode"] == "blacktop" else f"{w}–{l}", line=None),
    recap=dict(title=M["name"], tiles=[
        ["Final" if g["mode"] == "blacktop" else "Series", f"{games[0][0]}–{games[0][1]}" if g["mode"] == "blacktop" else f"{w}–{l}", "Game to 21" if g["mode"] == "blacktop" else f"{len(games)} games", True],
        ["Best pick", last(best["name"]), f"{best['rating']} OVR · ${best['paid']}", False],
        ["You spent", f"${spent('user')}", f"They spent ${spent('cpu')}", False],
    ]),
)
def merge(a, b):
    for k, v in b.items():
        if k == "rounds" and isinstance(v, dict):
            for i, ov in v.items():
                a["rounds"][int(i)].update(ov)
        elif isinstance(v, dict) and isinstance(a.get(k), dict):
            merge(a[k], v)
        else:
            a[k] = v
merge(V, over)
slots = "" if g["mode"] != "blacktop" else "window.SLOT_XY = { B: [250, 128], W: [110, 290], G: [390, 290] };\n"
open(os.path.join(out, "video.js"), "w").write(
    f"// Made by tools/make_video.py from game.json ({g['seed']}); edit overrides.json and rerun, not this file.\n{slots}window.V = {json.dumps(V, indent=1, ensure_ascii=False)};\n")
print(f"{out}: {len(rounds)} rounds, keys {[i for i, x in enumerate(rounds) if x['key']]}, games {games}, power {power}")
