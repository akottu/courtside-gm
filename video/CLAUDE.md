# video/

Trailers and Shorts for YouTube, made outside the app. Read [README.md](README.md) first.

- **Not part of the app.** Nothing in `src/` imports from here, and nothing here ships; it's excluded from the TypeScript build. `tools/make_players.tsx` may import from `@/` (it renders the site's own jerseys), run with `npx tsx` from the repo root.
- **No audio or video files in git.** The repo is public: songs (and edits of them) and rendered videos stay out (`.gitignore`). Commit the recipe that rebuilds a soundtrack, never the soundtrack.
- **Every soundtrack at -14 LUFS, true peak -1 dB** (`tools/normalize.sh`), listed in `music/tracks.json` with its credit line.
- **Look at stills before a full render**, at the busiest moments; a render takes 5-10 minutes.
- **Database reads only** when pulling a real draft (`select`), like everywhere else.
