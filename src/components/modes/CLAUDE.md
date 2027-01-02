# src/components/modes/: mode gates and the daily puzzles

Two things: what stands in front of a mode's page (is it open to this player, in a pool they own), and the daily puzzles' own screens (Perfect Team, Power Golf, Higher or Lower, Rescue Job) with their shared result parts. Follows `src/components/CLAUDE.md`.

## Opening a mode

| File | Holds |
|---|---|
| `ModeGate.tsx` | Wraps a mode's page: a player who hasn't opened the mode sees how to, one sent to a pool they don't own sees how to get it |
| `ModeUnlockActions.tsx` | How to open a locked mode: progress in the one before it, then the Buy button |
| `LockedPool.tsx` | A mode's page opened in a pool the player doesn't own: buy it here, or pick another |
| `ModesTab.tsx` | The Shop's and the profile's Modes tab: every mode, open, on sale, or what puts it on sale |
| `modeLinks.ts` | Where each mode on the unlock ladder is played |

## The daily puzzles

| File | Holds |
|---|---|
| `PerfectTeamBoard.tsx` | Perfect Team: pick five within the budget, then see the best team the money could buy |
| `PerfectLineup.tsx` | One Perfect Team lineup with each seat's penalty and chemistry |
| `BeatTheNumber.tsx`, `BeatNumberBoard.tsx` | Power Golf: the puzzle, its result and board; the market and your five |
| `HigherLowerBoard.tsx`, `HlPlayerCard.tsx` | Higher or Lower: the two players, the buttons, the streak; one side's card |
| `RescueJob.tsx`, `RescueBanner.tsx` | Rescue Job on the draft screen and its results; the banner saying what you inherited |
| `PuzzleActions.tsx` | Every puzzle's buttons after a result, one layout for all |
| `PuzzleClock.tsx` | The time a daily puzzle has taken |
| `PuzzleRatingNote.tsx` | Under a rated puzzle's result: win, draw or loss, and how the ratings moved |
| `PuzzleStandings.tsx` | Today's board and the all-time standings, on two tabs |
| `lineupRowKey.ts` | A lineup row's React key (a player or an open seat, never the same) |
