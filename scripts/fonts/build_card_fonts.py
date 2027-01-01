"""Build the link-preview cards' fonts (src/server/share/fonts): static WOFF copies of the site's fonts, since
Satori (next/og) reads neither WOFF2 nor variable fonts. The site's styles (tailwind.config.ts): Bungee for the
headline (title), Russo One for the label over it, Titillium Web for text, Titillium Web Bold for the button, Spicy Rice (the
rating face) for the big score and Oxanium 600 (the money face) for the address under it (the wordmark is Bungee).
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
        ("RussoOne-Regular.woff2", "russo-one-400.woff"),
        ("TitilliumWeb-400.woff2", "titillium-web-400.woff"),
        ("TitilliumWeb-700.woff2", "titillium-web-700.woff"),
        ("SpicyRice-Regular.woff2", "spicy-rice-400.woff"),
    ]:
        save(TTFont(os.path.join(FONTS, src)), name)
    save(instancer.instantiateVariableFont(TTFont(os.path.join(FONTS, "Oxanium-Variable.woff2")), {"wght": 600}), "oxanium-600.woff")


if __name__ == "__main__":
    main()
