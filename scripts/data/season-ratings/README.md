# Season ratings (work in progress)

Rates every NBA, ABA and BAA season from Basketball-Reference data, for player
versions ("2016 LeBron, Cavaliers"). Not wired into the game yet.

## Data (not committed; fetch into this folder)

- `repo/`: `git clone --depth 1 https://github.com/sumitrodatta/bball-reference-datasets repo`
  (Basketball-Reference season tables: advanced, totals, awards, All-NBA, All-Star, play-by-play on/off)
- `538/`: `git clone --depth 1 https://github.com/fivethirtyeight/nba-player-advanced-metrics 538`
  (playoff RAPTOR, 1977-2020)

Committed here: playoff tables for 1952-1976 and 2021-2026 (`po/`, from
Basketball-Reference's playoff advanced pages), Finals MVPs, champions, ABA
Playoffs MVPs and the 2025-26 awards the dataset doesn't have yet.

## Run

```bash
python3 rate2.py      # season_ratings2.csv: every season's score and rating
python3 lists.py x    # career.csv: peak, body of work, all-time (prints the lists)
python3 mapids.py     # player_ids.json: players.json id -> Basketball-Reference id
python3 awardcheck.py # players.json accolades that disagree with Basketball-Reference
```

Needs Python 3 with pandas and numpy.
