# src/components/play/: starting a game

New game (who you play, which mode, the pool and CPU level, then one start button), the online and friend settings, your open games, and what every game screen shares around the draft: the Rules and Pool buttons, the way back, the live clock, resigning, and "Finish your game first". Follows `src/components/CLAUDE.md`.

## New game

| File | Holds |
|---|---|
| `NewGame.tsx` | The New game screen: opponent, mode, pool and level, standings, the start button (`?vs=` and `?mode=` preselect) |
| `OpponentPicker.tsx` | Step 1: who it's against |
| `opponentTone.ts` | Each opponent's colour on New game |
| `NewGameModeList.tsx` | Step 2: the modes this opponent can play |
| `PoolPicker.tsx` | The pool dropdown: Random, your pools, pools for sale, the Shop |
| `CpuLevelSlider.tsx` | Which CPU level: the seven levels on a slider, their style and rating, or Random |
| `ModeStandings.tsx` | A mode's standings on New game, and which paid board they are |
| `AllModesBoard.tsx` | Who leads each mode |
| `ModeTileRating.tsx`, `ModeRatingLine.tsx` | A mode tile's rating and place; your rating and record in the chosen mode |
| `PuzzleDoneMark.tsx` | A daily puzzle's tile mark once done today |
| `SetupControls.tsx` | Building blocks for the settings (`Label`, `Choice`, `Chips`, `ShotClockPicker`) |
| `OnlineSettings.tsx`, `OnlineOneOnOne.tsx`, `OnlineLobbySeats.tsx` | Online: how it's played, opening a 1v1, a group's lobby filling up |
| `FriendSettings.tsx`, `InviteField.tsx` | A game with friends: who's invited and the mode's few choices |
| `GmName.tsx` | "You appear as …" with an inline rename |
| `PendingChallenges.tsx` | Challenges waiting on your answer |
| `JoinByCode.tsx` | Joining a private match by its code |
| `YourGames.tsx` | Your head-to-head and group games, the ones waiting on you first |
| `OpenGames.tsx` | Public games waiting for players |
| `BotWait.tsx` | On a live Online game's waiting screen, asks the server to seat an online bot after a minute |

## Around every game

| File | Holds |
|---|---|
| `GameInfoButtons.tsx` | The Rules and Pool buttons every game screen has, in the same spot |
| `ModeRulesModal.tsx` | How a mode plays, step by step, with its trailer |
| `GameNav.tsx` | Under the bid pad: back to where the game came from, and Exit game |
| `BackButton.tsx` | The link back to Online, New game or home |
| `LiveClock.tsx` | Counts down to a deadline the server set, nudging it when it reaches zero |
| `ActiveGameGate.tsx` | The unfinished CPU game: the white flag on its own page, "Finish your game first" elsewhere |
| `FinishGameFirst.tsx` | That screen: resume it, or resign it |
| `ResignFlag.tsx`, `ResignConfirm.tsx` | The white flag, and "Resign this game?" |
| `gamePaths.ts` | The pages a CPU game is played on (where "Finish your game first" applies) |
