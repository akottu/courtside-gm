# src/server/share/: link-preview cards

What the Open Graph images (`opengraph-image.tsx`, `/share/og`) need on the server: the fonts next/og draws with and the jersey lettering traced into outlines, because the renderer (Satori) can't use the page's fonts. Server-only, like all of `src/server/` (see `src/server/CLAUDE.md`). `next.config.mjs` traces this folder into the routes that use it.

| File | Holds |
|---|---|
| `cardFonts.ts` | The cards' fonts (static copies of the site's styles) read from `fonts/`, in the shape next/og takes |
| `jerseyLettering.ts` | Jersey numbers and words traced into outlines from the jersey fonts in `jersey/`, placed as the browser places them (`components/ui/JerseySvg`) |
| `matchCards.ts` | A match's or group's preview (names, pool, score), read with the server key so private invites work |

| Folder | Holds |
|---|---|
| `fonts/` | WOFF copies of the site's fonts for the cards (`scripts/fonts/build_card_fonts.py`) |
| `jersey/` | WOFF copies of the jersey lettering fonts (`scripts/fonts`) |
