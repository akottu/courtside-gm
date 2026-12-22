# Courtside GM videos

Trailers and Shorts for the Zoltaba YouTube channel: a draft played on the site, redrawn in the game's own style and cut to the beat of a soundtrack. Nothing here is part of the app; it isn't built, deployed or imported by `src/`.

| Folder | What's in it |
|---|---|
| `templates/landscape/` | The 2:00 trailer (1920x1080): intro and title, the draft with both courts side by side, lineups, the series, the recap and end card. |
| `templates/short/` | The ~59s Short (1080x1920): opens one bar before the drop, your lineup on the background court during the draft, both teams on one court for the lineups, the series, the end card. |
| `templates/mystery/`, `templates/mystery-short/` | Mystery's trailer and Short on Anxiety: the hidden-player card (`shared/mystery-card.js`), hints bought on the beat, the card flipping to reveal him. |
| `shared/` | What both use: `components.js` (player card, bid result, court, bid pad) and `assets/` (Barlow and Geist fonts, the app icon). |
| `games/<game>/` | One game's players: `players.json` (who, which season and team, rating, chips) and `players.js`, made from it by `tools/make_players.tsx`. |
| `music/` | `tracks.json` (every soundtrack: credit, beats, sections, which modes use it) and `recipes/` (rebuild each soundtrack from the original song). |
| `tools/` | Render, stills, track analysis, editing and loudness tools. |

## Where the audio lives

**Not in git.** The repo is public, and committing a song (or our edit of it) would publish it for anyone to download; free-for-creators music allows using it in videos, not redistributing it. Keep the original MP3s and the built soundtracks outside the repo (`video/music/*.wav` and `*.mp3` are ignored). A recipe rebuilds each soundtrack from the original song:

```bash
video/music/recipes/no_filter.sh "NEFFEX - No Filter.mp3" /tmp/music     # no-filter-2m.wav, no-filter-short.wav
python3 video/music/recipes/anxiety.py "NEFFEX - Anxiety.mp3" /tmp/music # anxiety-2m.wav (~8 min: splits the voice out)
```

Every soundtrack is leveled to **-14 LUFS, true peak -1 dB** (`tools/normalize.sh`): YouTube plays everything at about -14, so louder only risks clipping, and every video sounds the same level.

## Making a video

1. **Pick the game and the soundtrack.** Mode trailers: a game recorded on the site. Real drafts: a saved game (`games` table: `draft_history`, `series_log`, rosters, `cpu_tier`; read-only queries). Soundtracks by mood in `music/tracks.json`.
2. **Make the players file.** Write `games/<game>/players.json`, then from the repo root: `npx tsx video/tools/make_players.tsx video/games/<game>/players.json video/games/<game>/players.js`. Point the template's `index.html` at it.
3. **Set the story.** The game's rounds, rosters and series are data near the top of each template's script (`ROUNDS4` / `ROUNDS`, `USER_FINAL`, `CPU_FINAL`, `GAMES`, the recap). Copy the template for a new mode; modes that play differently need their own scenes.
4. **Set the beat.** Each template has a beat clock (`P`, the section times). For a new soundtrack, run `python3 video/tools/analyze_track.py song.wav` and put its period, phase and section downbeats in `tracks.json` and the template. Things land on beats (`b(n)`), big moments on downbeats.
5. **Check stills, then render.** Serve the folder, look at the busiest moments, then render once:
   ```bash
   cd video && python3 -m http.server 8090 &
   node video/tools/stills.mjs http://127.0.0.1:8090/templates/landscape/ 1920x1080 /tmp/stills 15 52 86 100
   node video/tools/render.mjs http://127.0.0.1:8090/templates/landscape/ 1920x1080 /tmp/scenes
   printf "file '/tmp/scenes/s%d.mp4'\n" 0 1 2 3 4 5 6 > /tmp/list.txt
   ffmpeg -f concat -safe 0 -i /tmp/list.txt -c copy /tmp/video.mp4
   ffmpeg -i /tmp/video.mp4 -i /tmp/music/no-filter-2m.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -t 120 -movflags +faststart trailer.mp4
   ```
   The Short: `templates/short/`, `1080x1920`, sections `0 1 2 3`, `no-filter-short.wav`, `-shortest`. Render runs about 10 minutes for a trailer, 5 for a Short; re-render just the sections you changed (`render.mjs ... 3,4`).

## How the pages work

A template is a page whose `window.seek(t)` draws the frame at `t` seconds (it returns a promise: images decoded) and whose `window.SECTIONS` lists where each render file starts. Scenes are functions of time; nothing animates on its own, so every frame is exact. `kicks(t)` gives the beat and downbeat pulses that make everything bounce; `energy(t)` scales them by section (quiet parts move less). The background court is a canvas drawn to NBA proportions; in the Short the court moves with the stage so the players stay on their spots.

## Soundtracks: speed up, don't splice

Getting a song to 2:00 by speeding it up (pitch kept, or tape-style like Anxiety) is seamless. Cutting out sections can leave audible hiccups even on phrase lines (the music on either side doesn't always match); only cut where you've listened and it's clean. Go through new tracks one at a time, by ear.

## Look and rules learned so far

- Draw the game's pieces, never screenshots: the card, bid result and courts are modelled on the site (tier-metal borders, the site's own jersey art, gold court lines).
- The opponent is "Them", never "CPU". Show their real budget as it drops.
- Results land on downbeats; no white flashes. Cards stay on one line (the trailer drops the All-Star chip).
- Labels on the court sit on dark tabs so court lines never cross them.
- Shorts: content from the first frame; nothing important in the bottom ~15% or the right edge (YouTube's buttons and caption); start on the build-up, not mid-drop.
- Every description credits the music (`credit` in `tracks.json`).

## Posting

Plan: a backlog first, uploaded to YouTube as **Private**; at launch each gets a publish time (noon ET) and YouTube releases it. Long videos alternate mode trailers and real drafts; Shorts daily. The YouTube upload connector takes a public URL to the file (at most 100 MB).
