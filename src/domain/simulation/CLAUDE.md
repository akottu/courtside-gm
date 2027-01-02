# src/domain/simulation/: playing the series

How rosters become results: the best-of-7 (or one game to 21), how much luck it has, the box scores, and a profile's record. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`); every draw comes from a named stream so a seeded series replays exactly.

| File | Holds |
|---|---|
| `simulation.ts` | A team's strength, one game, a series (`SERIES_GAMES`, `WINS_TO_TAKE_SERIES`, home court), the odds of winning a series, and stretching a gap to the luck curve (`luckyStrengths`) |
| `luck.ts` | How much luck a series has, measured against the players actually dealt (`luckWinProbability`, the spread of possible teams) |
| `goingIn.ts` | A finished series' odds before it started, for the results screen, and whether the result was an upset |
| `boxScore.ts` | Box scores that always add up: each team's real score split among its players and into quarters |
| `draftBoxScores.ts` | Box scores straight from a finished draft (the mode's slot labels, penalties, Full GM minutes), kept apart so `boxScore.ts` needs no draft or mode code |
| `stats.ts` | A profile's numbers from its saved games: record by pool, best team, streaks |
