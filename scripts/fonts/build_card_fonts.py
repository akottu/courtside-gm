"""Build the link-preview cards' fonts (src/server/share/fonts): static WOFF copies of the site's fonts, since
Satori (next/og) reads neither WOFF2 nor variable fonts. Barlow Condensed Bold for headings, Dosis 500 and 700 for
text, Oxanium 600 for numbers, Courtside Varsity for the wordmark's GM. All SIL Open Font License (src/app/fonts).

Usage: python3 scripts/fonts/build_card_fonts.py   (needs fonttools and brotli)"""
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONTS = os.path.join(ROOT, "src", "app", "fonts")
OUT = os.path.join(ROOT, "src", "server", "share", "fonts")


def save(font, name):
    font.flavor = "woff"
    font.save(os.path.join(OUT, name))


def main():
    os.makedirs(OUT, exist_ok=True)
    save(TTFont(os.path.join(FONTS, "BarlowCondensed-Bold.woff2")), "barlow-condensed-700.woff")
    for src, name, weight in [
        ("Dosis-Variable.woff2", "dosis-500.woff", 500),
        ("Dosis-Variable.woff2", "dosis-700.woff", 700),
        ("Oxanium-Variable.woff2", "oxanium-600.woff", 600),
    ]:
        save(instancer.instantiateVariableFont(TTFont(os.path.join(FONTS, src)), {"wght": weight}), name)
    save(TTFont(os.path.join(FONTS, "CourtsideVarsity-Regular.woff2")), "varsity.woff")


if __name__ == "__main__":
    main()
