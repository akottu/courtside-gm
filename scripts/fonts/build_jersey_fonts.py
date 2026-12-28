"""Build the jersey fonts (jersey-fonts.json) into src/app/fonts/jersey/, and print each one's size-adjust: the
percentage that makes its digits as tall as the classic font's (src/app/fonts/jerseyFonts.ts).

Usage: python3 scripts/fonts/build_jersey_fonts.py <folder holding node_modules/@fontsource>"""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "src", "app", "fonts", "jersey")


def main(fontsource_root):
    fonts = json.load(open(os.path.join(HERE, "jersey-fonts.json")))["fonts"]
    os.makedirs(OUT, exist_ok=True)
    heights = {}
    for f in fonts:
        src = f["source"]
        src = os.path.join(ROOT, src) if src.startswith("src/") else os.path.join(fontsource_root, "node_modules", "@fontsource", src)
        dst = os.path.join(OUT, f"{f['key']}.woff2")
        res = subprocess.run(
            [sys.executable, os.path.join(HERE, "lighten_font.py"), src, dst, str(f["lighter"]), f"Courtside Jersey {f['name']}"],
            capture_output=True, text=True, check=True,
        )
        heights[f["key"]] = float(res.stdout.split()[-1])
    ref = heights["classic"]
    print(json.dumps({k: round(ref / h * 100, 1) for k, h in heights.items()}))


if __name__ == "__main__":
    main(sys.argv[1])
