# src/content/: static content

Data the game ships with. The rules that read it live in `domain/`; this folder only holds the data.

**May import:** `domain/` types only.

| File | Holds | Read by |
|---|---|---|
| `players.json` | Every player: ratings, positions, teams, eras | `domain/players/` |
| `pools/*.json`, `pool-order.json` | The themed pools and the order they're listed in | `scripts/data/build-pool-data.ts` (see Rules) |
| `families.json` | Brothers, and fathers and sons, drafted as package deals in the family pools | `domain/players/families.ts` |
| `seasonAwards.json` | What each player won each season (MVP, All-NBA…), by player id and year | `build-pool-data.ts`, which adds it to season versions |
| `achievementTiers.json` | Each achievement's reward tier | `domain/progression/` |
| `coaches.ts` | The Franchise's head coaches: rating, best-known team, one line | `domain/modes/franchiseCoach.ts` |
| `trailers.ts` | Every mode trailer posted to YouTube, with its Short and post times | `domain/site/trailers.ts` |
| `devNotes.ts` | The weekly Dev Notes page | the `/dev-notes` page, the footer's Dev Notes link |
| `site.ts` | Site name, URL (`SITE_URL`, the bare domain, and `SITE_HOST` as share cards print it), the emails' default sender, contact, the footer's links, the legal pages' date | the site chrome and legal pages |

## Rules

- **After editing anything in `pools/` or `pool-order.json`,** run `npx tsx scripts/data/build-pool-data.ts` to regenerate the pool data (`src/domain/players/poolData.generated.ts`, `poolIndex.generated.ts` and `public/data/pools-<hash>.json`). A test fails if you forget.
- `players.json` is edited directly. `scripts/data/gen-players.mjs` is out of date (it has 252 of the players): running it would drop the rest.
- Prettier skips this folder so the JSON stays as the generators write it.
