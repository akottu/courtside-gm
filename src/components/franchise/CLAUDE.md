# src/components/franchise/: the Franchise

The Franchise page's parts: the live board of lots (players and head coaches), a team's 13-man roster and its coach, the month's power, and a finished month's playoffs and standings. The rules are in `domain/modes/franchise.ts`. Follows `src/components/CLAUDE.md` (props in, events out, data from hooks, looks from `kit/`).

| File | Holds |
|---|---|
| `FranchiseLotCard.tsx` | A player on the board: how long he stays, who he is, his falling price, what claiming him does, the Claim button |
| `FranchiseCoachLot.tsx` | A head coach on the board: his style, price, what hiring him does, the Hire button |
| `LotStats.tsx` | The bottom of a board card, the same height on every card: one line, then what the claim adds, costs and nets |
| `FranchiseRoster.tsx` | A 13-man roster as the lineup it will play, re-seated after every claim |
| `FranchiseCoachRow.tsx` | The head coach at the head of a roster: what his style lifts, what he cost, his chemistry |
| `CoachCard.tsx` | The head coach as a card on the bench |
| `CoachBadge.tsx` | A head coach drawn the size of a player's jersey (suit in his team's colours) |
| `AdjustmentGap.tsx` | Invisible room for a row's adjustments column, so rows without one line up |
| `CenturyPower.tsx` | A team's power, burning once it's 100 or more |
| `CenturyCelebration.tsx` | The moment a team first reaches 100 power this month |
| `FranchiseMonthResults.tsx` | A finished month: the champion, the playoffs, the final standings |
| `FranchisePlayoffs.tsx` | The month's playoff bracket |
| `FranchiseSeriesDetail.tsx` | One playoff series: each game's score, then both teams on their courts |
| `FranchiseStandings.tsx` | A finished month's standings; tap a team for its roster |
| `MonthMark.tsx` | Each month's own icon (January's snowflake…) |
| `franchiseColors.ts` | The Franchise's colour, the lot button's look and the cycle hint |
