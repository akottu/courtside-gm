"""Asked-for numbers that aren't among the numbers Jersey Grid has him wearing for that franchise."""
import json, os, re, glob, sys
sys.argv = sys.argv[:1]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "season_numbers.py")).read().split("out, amb, missing")[0])
from collections import defaultdict
sus = []
for f in sorted(glob.glob(os.path.join(H, "numbers", "*-ask.txt"))):
    tag = os.path.basename(f)[:-8]; lg, season = tag.split("_")
    for line in open(f):
        m = re.match(r"^(.+?) \(([A-Z0-9]+)\): (\S+)$", line.strip())
        if not m: continue
        name, team, num = m.groups()
        nums = jg_by.get(norm(name)) or {}
        fr = FRANCHISE.get(team)
        fits = {n for n, ks in nums.items() if fr in ks}
        got = set(num.split("/"))
        if fits and not (got & fits):
            sus.append(f"{tag} {name} ({team}): page {num}, Jersey Grid {sorted(fits)}")
print(len(sus)); print("\n".join(sus))
