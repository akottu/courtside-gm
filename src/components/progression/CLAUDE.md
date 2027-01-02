# src/components/progression/: boards, missions and achievements

The cards and boards a player climbs: the Daily Draft, Weekly Challenge and Daily Mode cards with their standings, missions and the streak, achievements, mode ratings and leaderboards. The boards' rows are one part (`StandingsBoard`, `StandingsRow`) wherever a short board is shown (react-standards §11). Follows `src/components/CLAUDE.md`.

## Home cards and their boards

| File | Holds |
|---|---|
| `DailyThemeCard.tsx` | The Daily Draft card, with its board |
| `WeeklyChallenge.tsx` | The Weekly Challenge card: the week's game, time left, Play, the board (and last week's) |
| `ChallengeStandings.tsx` | The Weekly Challenge's standings |
| `ModeOfTheWeekCard.tsx` | The Daily Mode card: today's mode, time left, your rank and prize, today's and yesterday's boards |
| `ModeWeekStandings.tsx` | A Daily Mode day's board |
| `StandingsBoard.tsx` | A home card's short standings: the header and always `limit` rows |
| `StandingsRow.tsx` | One GM's place on a board |
| `UnrankedRow.tsx` | The player's own row on a board they aren't on yet |
| `RankLine.tsx` | The player's line on a board card ("Ranked 4th · W 4-1 · Power 89.2") |
| `PrizeLine.tsx` | What a board pays, said where you read it |
| `ShareRankButton.tsx` | Sharing your place on a board |

## Missions, streak, achievements

| File | Holds |
|---|---|
| `StreakAndMissions.tsx` | Your streak and every mission: daily, weekly, monthly |
| `MissionSheet.tsx` | One mission opened: what counts, how far along you are, a button to where it's done |
| `DailyStreak.tsx` | The daily streak as a compact badge |
| `AchievementsPanel.tsx` | Every achievement by category, with progress |
| `AchievementToasts.tsx` | Toasts for new achievements (rendered once, inside `AchievementsProvider`) |

## Ratings and collections

| File | Holds |
|---|---|
| `ModeRatings.tsx` | A player's rating in each mode |
| `Leaderboard.tsx` | The public top 10 by win percentage (vs CPU page) |
| `CollectionBook.tsx` | The players a GM has drafted, by pool, against how many there are |
| `PoolPlayCallout.tsx` | The pool page's play box: the general rule, then what's true for the viewer |
