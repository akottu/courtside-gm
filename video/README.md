# Courtside GM videos

Trailers and Shorts for the Zoltaba YouTube channel: a draft played on the site, redrawn in the game's own style and cut to the beat of a soundtrack. Nothing here is part of the app; it isn't built, deployed or imported by `src/`.

| Folder                                           | What's in it                                                                                                                                                                                                                                                     |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `templates/landscape/`                           | The 2:00 trailer (1920x1080): intro and title, the draft with both courts side by side, lineups, the series, the recap and end card.                                                                                                                             |
| `templates/short/`                               | The ~59s Short (1080x1920): opens one bar before the drop; during the draft the log on top, their bid row, the card, your bid row and your lineup on the bottom half of the background court; both teams on one court for the lineups; the series; the end card. |
| `templates/deficit/`, `templates/deficit-short/` | Deficit on Go Down Swinging: you start $10 against $25, they spend, you wait, down 1–3, win in 7. Played on the engine with `tools/play_deficit.ts`. |
| `templates/sunk-cost/`, `templates/sunk-cost-short/` | Sunk Cost on No Turning Back: $50 each and every bid is spent; they burn $31 on bids they lose, fill up free, tie it 2–2, you win in 6. Played on the engine with `tools/play_sunk_cost.ts`. |
| `templates/full-gm/`, `templates/full-gm-short/` | Full GM on Til I Hear 'Em Say: 13-man rosters with a bench (`benchGrid`), $100 each; they spend $56 on Kareem and get ten free, you spread it over thirteen, Bird for $7, down 2–3, win in 7. Played on the engine with `tools/play_full_gm.ts`. |
| `templates/snake/`, `templates/snake-short/` | Snake Draft on Free Me: no money, a board of twelve and the 1-2-2-2-2-1 order along the top; they take Bird first, you answer with Jordan and Willis Reed, Game 7 position by position, you win in 7. Played on the engine with `tools/play_snake.ts`. |
| `templates/mystery/`, `templates/mystery-short/` | Mystery's trailer and Short on Anxiety: the hidden-player card (`shared/mystery-card.js`), hints bought on the beat, the card flipping to reveal him.                                                                                                            |
| `templates/auction/`, `templates/auction-short/` | Any 1v1 auction mode, laid out on its song by itself: `?g=<game folder>` loads the game's `video.js` (window.V: title card, hook, rounds, lineups, series, recap) and the song's bars and sections (`music/fits/<song>.js`). The hook lands on the first drop, the deciding game on the last big drop, the draft fills the bars between. Each mode's way of bidding: sealed, second price (`pays`), rising (Bidding War), falling (Falling Price), pairs (Package Deal, Give and Take), traits (X-Factor), "put up by" (Nomination), market ticks (Stock Market), steals (`stolenBy`: the corner stamp turns into the steal), bonus chips (Locker Room, `tags`), the pick up for bid before the player (Pick Auction, `pickedBy`), 3-on-3 and one game to 21 (Blacktop); `V.stamps` renames a stamp (Steal: a pass is "Won"). Used for Blacktop, X-Factor, Nomination, Bidding War, Package Deal, Second Price, Falling Price, One-Man Show, Luxury Tax, Stock Market, Steal, Downhill, Give and Take, Locker Room, Pick Auction and the Daily Draft, Weekly Challenge and Mode of the Week. |
| `templates/run/`, `templates/run-short/` | The solo runs (Gauntlet, Cinderella, Survivor, Playoff Run): a path of rounds along the top, each round's teams, power and result, quick rounds four to a bar, the last one on the climax. |
| `templates/franchise/`, `templates/franchise-short/` | Franchise of the Month: a month of real claims (read with a `select`, replayed through the engine's claim rules by `tools/play_franchise.ts`), the calendar, prices dropping, the 13 seats, the power climbing to Triple Digits. |
| `templates/explainer/`, `templates/explainer-short/` | Modes shown step by step rather than as one played game: the daily puzzles (Perfect Team, Higher or Lower, Power Golf, Rescue Job, from a day's real puzzles: `tools/puzzle_dump.ts <day> <out dir>`), Story Mode's teaser and the group modes (The Cut, Sealed List, Read the Room, Tag Team). `V.steps`: a label along the top, a headline, then an icon with `points` that build up, or a row of player cards (`miniCard`, all one size, a price tag on each) that turn on the step's middle bar (`reveal`, `after: {glow, dim, tag}`) with a `big` line; `V.climax` a big word and a stamp. |
| `shared/`                                        | What both use: `components.js` (player card, bid result, bid rows and revealed bids, court, bid pad) and `assets/` (Barlow and Geist fonts, the app icon).                                                                                                       |
| `games/<game>/`                                  | One game's players: `players.json` (who, which season and team, rating, chips) and `players.js`, made from it by `tools/make_players.tsx`.                                                                                                                       |
| `music/`                                         | `tracks.json` (every soundtrack: credit, beats, sections, which modes use it) and `recipes/` (rebuild each soundtrack from the original song).                                                                                                                   |
| `tools/`                                         | Render, stills, track analysis, editing and loudness tools.                                                                                                                                                                                                      |

## Where the audio lives

**Not in git.** The repo is public, and committing a song (or our edit of it) would publish it for anyone to download; free-for-creators music allows using it in videos, not redistributing it. Keep the original MP3s and the built soundtracks outside the repo (`video/music/*.wav` and `*.mp3` are ignored). A recipe rebuilds each soundtrack from the original song:

```bash
video/music/recipes/no_filter.sh "NEFFEX - No Filter.mp3" /tmp/music     # no-filter-2m.wav, no-filter-short.wav
python3 video/music/recipes/anxiety.py "NEFFEX - Anxiety.mp3" /tmp/music # anxiety-2m.wav (~8 min: splits the voice out)
```

An instrumental of any built soundtrack (for an A/B, or under parts heavy with text): `audio-separator built.wav --model_filename UVR-MDX-NET-Inst_HQ_3.onnx --output_format WAV --output_dir stems` (~5 min), then level the `(Instrumental)` stem with `tools/normalize.sh`.

Every soundtrack is leveled to **-14 LUFS, true peak -1 dB** (`tools/normalize.sh`): YouTube plays everything at about -14, so louder only risks clipping, and every video sounds the same level. Quieter would stay quiet (YouTube turns loud videos down but never turns quiet ones up). Shorts also fade in over their first 0.6 s when the audio is added (`afade=t=in:d=0.6`), so someone scrolling onto one isn't hit with a full-volume first beat. The posting order and each trailer's number are in [ORDER.md](ORDER.md).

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

## Making a mode's video from a played game

```bash
python3 video/tools/fit_song.py song.mp3 <song> <music dir>            # <song>-2m.wav, <song>-short.wav (-14 LUFS), music/fits/<song>.js
python3 video/tools/audio_env.py <music dir>/<song>-2m.wav video/music/env/<song>-2m.js   # and -short
npx tsx video/tools/play_mode.ts <mode> <pool> all-star 250 sims.json  # plays the mode on the engine; the best games
python3 video/tools/make_video.py sims.json <seed> video/games/<g> video/games/<g>/overrides.json   # video.js (+ players.json)
npx tsx video/tools/make_players.tsx video/games/<g>/players.json video/games/<g>/players.js
node video/tools/plan.mjs "http://localhost:8095/templates/auction/index.html?g=<g>"  # where each part lands, in bars
```

`overrides.json` holds the words (lines on rounds, the recap, the Short's hook); the rest comes from the game.
Solo runs: `play_run.ts` (Gauntlet, Cinderella, Survivor; `USER_BRAIN=legend` bids for you as a Legend CPU would),
`play_playoff.ts`, then `make_run.py`.

## How the pages work

A template is a page whose `window.seek(t)` draws the frame at `t` seconds (it returns a promise: images decoded) and whose `window.SECTIONS` lists where each render file starts. Scenes are functions of time; nothing animates on its own, so every frame is exact. `kicks(t)` gives the beat and downbeat pulses; `energy(t)` scales them by section (quiet parts move less). The beat moves only the background glow, the court lines and single pieces as they land (a card, a token, a bid); the whole frame moves only on a `hit`. The background court is a canvas drawn to NBA proportions.

## Soundtracks: speed up, don't splice

Getting a song to 2:00 by speeding it up (pitch kept, or tape-style like Anxiety) is seamless. Cutting out sections can leave audible hiccups even on phrase lines (the music on either side doesn't always match); only cut where you've listened and it's clean. Go through new tracks one at a time, by ear.

## Look and rules learned so far

- **The pulse follows the music, not a metronome:** rings leave the centre circle on the drum hits, each as big as the hit is hard, and the circle glows with the music's loudness, so quiet parts barely move and the drops throw big rings (`drawPulse`). Every soundtrack needs its `music/env/<track>.js` (`python3 tools/audio_env.py <track.wav> music/env/<track>.js`: loudness and drum hits only, no audio), loaded before `shared/components.js`.
- **Every new event starts on beat 1 of a bar:** a card coming in, the bids being shown, a line of text, a game result, a stamp. What follows from it (the winner lighting up, a player landing, money leaving) lands later in that bar, usually beat 3. Nothing new starts mid-bar. Schedule scenes in bars (`barAt(n)`, `on3(n)` in `templates/deficit`), not in loose beats.
- **No whole-frame shake or zoom on the beat, and no equalizer bars.** First viewers (Dec 2026) all found them hard to watch. The beat lives in the glow, the court lines and the piece that just landed. The whole frame punches only on the big moments, about 5 a video (`hit(t, tb)`: the drop, "Sold", a steal, Game 7, the win). Instead the pieces move (`setBeat` in each `seek`): on each beat two random players a side hop, together, the card breathes, each round's card flies in from the right (`whip`), the draft log ripples on each bar, and a pulse leaves the court's centre circle on every beat, lighting the court lines as it rolls out, with a big one on each bar (`drawPulse`). The young audience scrolls fast, so the frame should never look still.
- **You on the bottom, them on top** in Shorts: their bid row above the card, yours below it, your five on the bottom half of the court (nearest the viewer). In trailers, each side's bid sits over its own court (`sideBids`).
- **Bids reveal like players land:** sealed `?` until both slam in at once, then the winner's number lights up in its colour (you gold, a steal green, them red) and throws a ring; the loser's goes grey (`bidNum`, `bidRow` in `shared/components.js`).
- Money shows as "$14 left", and a "−$9" floats off when someone pays.
- Draw the game's pieces, never screenshots: the card, bid result and courts are modelled on the site (tier-metal borders, the site's own jersey art, gold court lines).
- The opponent is "Them", never "CPU". Show their real budget as it drops.
- Results land on downbeats; no white flashes. Cards stay on one line (the trailer drops the All-Star chip).
- Labels on the court sit on dark tabs so court lines never cross them.
- Shorts: content from the first frame; nothing important in the bottom ~15% or the right edge (YouTube's buttons and caption); start on the build-up, not mid-drop.
- Every description credits the music (`credit` in `tracks.json`).

## Posting

Plan: a backlog first, uploaded to YouTube as **Private**; at launch each gets a publish time (noon ET) and YouTube releases it. Long videos alternate mode trailers and real drafts; Shorts daily. The YouTube upload connector takes a public URL to the file (at most 100 MB).

## Thumbnails

Each full trailer gets a face-off thumbnail (1920×1080 JPG): the screen split on a diagonal in the mode's two colors, the star's card on the seam under a short ribbon hook, your bid against theirs (theirs a "?" when the trailer reveals it), roster slots or budgets underneath. Each one's content comes from that trailer's cold open and lives in `templates/thumb/thumbs.js`; the layout is `templates/thumb/faceoff.js`. With the server on :8095:

```bash
CHROME_PATH=<chrome> node video/tools/thumbs_all.mjs <out dir> [id ...]   # "NN - <Mode> - Thumbnail.jpg"
```

Rules: three to five words in the ribbon; the bottom-right corner stays clear (YouTube puts the length there); no real photos, jerseys only. Shorts get no custom thumbnail (the Shorts feed doesn't show one, and uploading one needs the Partner Program): pick a frame from the first second or two.
