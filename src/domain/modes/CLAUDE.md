# src/domain/modes/: every mode's rules

Each alternative mode's own rules, the catalog that lists every mode, and how mode games are saved and rebuilt. A mode runs on the shared draft engine (`domain/draft/`) and adds only what's its own. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`).

**Adding a mode** means a file here with its rules, its entry in `catalog.ts`, its steps in `modeRules.ts`, and a `games_mode_valid` entry in `db/schema` before it ships; a rated head-to-head mode also gets its `GAME_MODES` entry in `modes.ts` and its `ModeEngine` in `modeEngines.ts` (a type error until it has one); a mode the AI GMs play gets its entry in `BOT_MODE_PLAYS` (`domain/pvp/botModes.ts`, the same). No screen should need to branch on the new mode's id (architecture-standards §8; refactor phase 2 moves the remaining branches onto the mode interfaces here).

## The lists every screen reads

| File | Holds |
|---|---|
| `catalog.ts` | `MODE_CATALOG`: every mode you can start, in display order, with its name, look, page, pitch, kind (1v1, Solo, Group, Puzzle) and who it can be played against, and how Play again repeats it; the New game screen's choices and links |
| `storedModes.ts` | What `games.mode` and `matches.mode` hold: `CPU_GAME`, `HEAD_TO_HEAD_MODES`, `isHeadToHead`, `isCpuGame`, `modeIdOfSave`, `soloModeOf`, `storedMatchMode` |
| `replay.ts` | Play again: `replayHref` (where a saved game's or the last set-up's Play again goes, from the mode's catalog `replay`: the same pool, or the run over), `replayMode` |
| `modes.ts` | The rated head-to-head modes (`GAME_MODES`, `GameModeId`): rules, budget, pool size, and the setup, team strength and series every screen and the server use (`createMatchDraft`, `modeStrength`, `simulateMatchSeries`, read from each mode's engine); the kind colours |
| `modeEngines.ts` | `ModeEngine`, the interface for how a rated mode runs on the shared draft (its deal, budgets, start, strength, series), and `MODE_ENGINES`, one per mode |
| `modeRules.ts` | How every mode plays, step by step, for the Rules button on each game screen |
| `groupRules.ts` | The same steps for the group modes |
| `modeRecord.ts` | How an alternative mode's game is written to `public.games` (`SAVED_GAME_MODES`, the roster, history and series shapes) |
| `savedGame.ts` | Rebuilding a finished draft from a saved `games` row, so a saved game shows the same results screen |
| `resign.ts` | The saved record of a draft resigned against the CPU (a loss, no series) |
| `poolNeeds.ts` | How many players a pool needs for a game of each mode |
| `liveScore.ts` | The power each side would finish with if the draft ended now, by the mode's own formula |
| `bracketRounds.ts` | A bracket round's name, in full or short |
| `xfactorSeries.ts` | The series for any 1v1 mode with X-Factor on, with the mode's own strength and game |

## One mode each

| File | Mode |
|---|---|
| `blacktop.ts` | Blacktop: 3v3, one game to 21, Guard / Wing / Big |
| `deficit.ts` | Deficit: the short side's budget, and the rating handicap per dollar short |
| `fullGm.ts` | Full GM: a 13-man roster, $100, slot weights, Star and Co-Stars |
| `mystery.ts` | Mystery: players hidden until won, hints bought on the one up (and the masked copy head-to-head players see) |
| `biddingWar.ts` | Bidding War: each player an open ascending auction, turn by turn on a clock |
| `fallingPrice.ts` | Falling Price: a Dutch auction, the price dropping a dollar a tick |
| `franchiseTag.ts` | Franchise Tag: each GM secretly tags one player (half price to win your own, double the other's) |
| `giveAndTake.ts` | Give and Take: five pairs, one per position; the higher bid takes the better of the pair |
| `lockerRoom.ts` | Locker Room: bonuses for what a roster's players share (teammates, famous duos, rivals), a cost for too many stars |
| `luxuryTax.ts` | Luxury Tax: a soft cap, with a growing power tax on every dollar past it |
| `mulligan.ts` | Mulligan: one chance to cancel a sale you lost and bid on him again |
| `oneManShow.ts` | One-Man Show: the best player counts double, the other four half |
| `packageDeal.ts` | Package Deal: players in pairs, one bid buys both, the weakest fit cut |
| `pickAuction.ts` | Pick Auction: bid for the next pick, then choose anyone on the board |
| `snakeDraft.ts` | Snake Draft: no money, picks 1-2-2-2-2-1 |
| `cutAndChoose.ts` | You Cut, I Choose: one side splits ten players into two teams, the other chooses |
| `steal.ts` | Steal: take a player the other side just won, for nothing |
| `stockMarket.ts` | Stock Market: ratings move after every sale, with a trend arrow each |
| `xfactor.ts` | X-Factor: a trait per player that may fire each game (Custom Games only) |
| `cinderella.ts` | Cinderella: a 16 seed in a 64-team bracket of AI GMs, one game a round, facilities growing each weekend |
| `survivor.ts` | Survivor: keep one team alive; after each series won the best player retires and a free agent replaces him |
| `soloGauntlet.ts` | The solo Gauntlet's ladder of CPU levels |
| `franchise.ts` | The Franchise: a month-long shared board of lots, prices, money and the month's standings |
| `franchiseCoach.ts` | The Franchise's head coach: styles, how much he lifts, his price |
| `franchiseBotSpend.ts` | How a Franchise bot plans its spending |

## The puzzles

| File | Holds |
|---|---|
| `puzzles.ts` | `PUZZLES`: the daily puzzles, one list for every place that shows them together |
| `puzzleIds.ts` | A daily puzzle's id (`d~2026-12-03`) and a practice one's (`x~…`) |
| `puzzleBoards.ts` | The day boards: everyone's try at today's puzzle, ranked, and a player's own days |
| `dailyRatings.ts` | Ratings for the solo puzzles, each try a game against the puzzle |
| `perfectTeam.ts` | Perfect Team: priced players, $25, the best five; how close you got |
| `perfectPuzzles.ts` | Rated Perfect Team puzzles: puzzle ids, ratings and the result of a try |
| `beatTheNumber.ts` | Power Golf (Beat the Number): beat a target team's power spending as little as you can |
| `higherLower.ts` | Higher or Lower: guess the next rating, the gap narrowing as the run goes |
| `rescueJob.ts` | Rescue Job: take over a blown draft at halfway and finish it |
