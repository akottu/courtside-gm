# Season ratings and player versions

Rates every NBA, ABA and BAA season from Basketball-Reference data, and turns
them into player versions ("2016 LeBron, Cavaliers"): the pools' entries are
season versions, with that season's team, rating, positions and honours so far.

## Data (not committed; fetch into this folder)

- `repo/`: `git clone --depth 1 https://github.com/sumitrodatta/bball-reference-datasets repo`
  (Basketball-Reference season tables: advanced, totals, awards, All-NBA, All-Star, play-by-play on/off)
- `538/`: `git clone --depth 1 https://github.com/fivethirtyeight/nba-player-advanced-metrics 538`
  (playoff RAPTOR, 1977-2020)

Committed here: NBA scoring champions (`scoring_champs.txt`, from Wikipedia's list of
annual scoring leaders), playoff tables for 1952-1976 and 2021-2026 (`po/`, from
Basketball-Reference's playoff advanced pages), Finals MVPs, champions, ABA
Playoffs MVPs and the 2025-26 awards the dataset doesn't have yet.

## Run

```bash
python3 rate2.py      # season_ratings2.csv: every season's score and rating
python3 lists.py x    # career.csv: peak, body of work, all-time (prints the lists)
python3 mapids.py     # player_ids.json: players.json id -> Basketball-Reference id
python3 awardcheck.py # players.json accolades that disagree with Basketball-Reference
python3 versions.py   # versions.json: a version per season for every player who was ever
                      # a rotation player (and everyone the game has)
python3 jerseys.py            # numbers/: season uniform-number pages (1983 on) -> jersey_numbers.json
python3 franchise_numbers.py  # numbers_fr/: franchise uniform-number pages, for seasons before 1983
python3 season_numbers.py     # season_numbers.json: each version's number (season pages first, then
                              # jg_numbers.json, every number a player wore per franchise, when he wore one)
python3 checkasks.py          # asked-for numbers that disagree with jg_numbers.json, to re-check
python3 build_pools.py ../../..  # builds every pool from its rule (see the top of the file); hand-picked
                                 # pools take their members from hand_pools.py and their prime seasons
(map_pools.py, the first pass that kept every pool's entries and only picked seasons, is kept for reference.)

hand_pools.py says who is in each hand-picked pool and where the list comes from: the rankings
(lists/*.txt, each with its source on top), the films and their characters, family, Olympians,
retired numbers, 2K covers, dunk champions. editorial.json holds the judgement pools (Clutch,
Fan Favorites...) as chosen. birth/ is Basketball-Reference's birthplace pages (every player born
outside the US); versions.py turns it into each player's country, with the exceptions it lists.

new_ids.json keeps the ids given to players the game didn't have (from 1000 up): commit it, never renumber.
npx tsx scripts/data/build-pool-data.ts   # then rebuild the compact pool data (from the repo root)
```

Needs Python 3 with pandas and numpy.
