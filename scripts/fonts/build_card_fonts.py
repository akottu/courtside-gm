"""Build the link-preview cards' fonts (src/server/share/fonts): static WOFF copies of the site's fonts, since
Satori (next/og) reads neither WOFF2 nor variable fonts. The site's styles (tailwind.config.ts): Bungee for the
headline (title), Rye for the label over it, Zilla Slab for text, Titillium Web Bold for the button, Oxanium 600 for
numbers and 800 for the score and the wordmark's GM, Barlow Condensed Black Italic for COURTSIDE.
All SIL Open Font License (src/app/fonts).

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
    for src, name in [
        ("Bungee-Regular.woff2", "bungee-400.woff"),
        ("Rye-Regular.woff2", "rye-400.woff"),
        ("ZillaSlab-400.woff2", "zilla-slab-400.woff"),
        ("TitilliumWeb-700.woff2", "titillium-web-700.woff"),
    ]:
        save(TTFont(os.path.join(FONTS, src)), name)
    for src, name, weight in [
        ("Oxanium-Variable.woff2", "oxanium-600.woff", 600),
        ("Oxanium-Variable.woff2", "oxanium-800.woff", 800),
    ]:
        save(instancer.instantiateVariableFont(TTFont(os.path.join(FONTS, src)), {"wght": weight}), name)
    save(TTFont(os.path.join(FONTS, "BarlowCondensed-BlackItalic.woff2")), "barlow-condensed-900-italic.woff")


if __name__ == "__main__":
    main()
