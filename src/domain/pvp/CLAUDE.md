# src/domain/pvp/: playing other people, and the AI GMs

The rules for games between people: head-to-head matches (live, async, sealed lists), group drafts and their finishes, Tag Team, "Beat my lineup" challenges, the rating scale, and the AI GM accounts (bots) that play like people. The server runs these and stores the state (`src/server/matchServer.ts`, `groupOps.ts`, `botTick.ts`); these files are the rules it runs. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`).

## Head-to-head and ratings

| File | Holds |
|---|---|
| `pvp.ts` | Match types and helpers shared by the server and the match screen: formats, clocks (live bids, async moves, lobbies), which side owes a move, the recap written for a match |
| `pvpEngine.ts` | A match's moves as patches to its stored state: joining, bids, placing, steals, nominations, sealed lists, the CPU's move when a side is away; `MatchRuleError` for a move the rules refuse |
| `rating.ts` | The rating scale every rated game uses (Elo stretched three times wide), its K factors, and the CPU levels' start ratings |
| `lineupChallenge.ts` | "Beat my lineup" challenges: reading what the browser sends, rebuilding the roster from the pool, the board of attempts |

## Group games

| File | Holds |
|---|---|
| `groupModes.ts` | The group modes, one `GroupModeDef` each in `GROUP_MODE_DEFS`: names and the lobby's words, who can play and how many, the format, how places and ratings settle, starting one against CPUs; what the server, the group screen and New game read instead of asking which mode it is |
| `groupActions.ts` | The group actions (`/api/group`) the browser and the server type alike (`SharedGroupAction`) |
| `groupDraft.ts` | A group draft (up to eight GMs, one pool): seats, bids, the queue, placing players, sealed lists, the finish (bracket or round robin) |
| `groupRoundRobin.ts` | Sealed List's finish: the round robin, then its top four's bracket |
| `groupGauntlet.ts` | Group Gauntlet: everyone drafts against the same CPU each round and the lowest power goes out |
| `tagTeam.ts` | Tag Team: teams of GMs each drafting one shared roster from their shares of the team's money |
| `groupRatings.ts` | Ratings in the group modes, by finishing place among the real accounts |
| `groupGames.ts` | A finished group game as rows for each account's history |
| `groupInvites.ts` | Invites to a group game: who was asked, who's still awaited, accepting and declining |

## The AI GMs (bots)

| File | Holds |
|---|---|
| `bots.ts` | The bot accounts (`BOTS`), which two are online in each 90-minute window, and what they're due to do |
| `botSchedule.ts` | How many games the bots play in a day and by when (`BOT_PASSES_PER_DAY` must match the job that starts them; root CLAUDE.md "Free-plan limits") |
| `botModes.ts` | How an AI GM plays each mode: `BOT_MODE_PLAYS`, one `BotModePlay` per mode (its draft, series and saved row, and how the server rates it: runs, rounds, the level a round meets), and `playBotGame` |
| `botModeKinds.ts` | The `BotModePlay` interface, `BOT_MODES`, and the kinds of game an entry is built from: a 5-man draft with the mode's own rules (`fiveMan`), the CPU arena's draft (`arena`), a mode's own roster (`ownRoster`) |
| `botPlay.ts` | What every bot game is made of: the bot's side of a draft (`playBotDraft`), the saved rows, the CPU level near the bot's, a rated Standard game and a Survivor run |
| `botPuzzles.ts` | How a bot plays the daily puzzles, through a haze that thickens at lower levels |
| `botWardrobe.ts` | A bot's shopping and dressing up: its tastes, and the errand it runs on a visit |
| `botBackpay.ts` | The coins owed to bots for games played before bots were paid like people |
| `fillers.ts` | The bots as filler entries on boards too few people have played, and trimming them once people fill the board |
