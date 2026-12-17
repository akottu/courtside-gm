# src/content/: static content

Data the game ships with: `players.json` (every player), `achievementTiers.json` (each achievement's reward tier), `pools/*.json` (the themed pools), `pool-order.json`, `devNotes.ts` (the weekly notes page), `site.ts` (site name, URL, contact).

**May import:** `domain/` types only.

## Rules

- **After editing anything in `pools/` or `pool-order.json`,** run `npx tsx scripts/data/build-pool-data.ts` to regenerate `the pool data (`src/domain/players/poolData.generated.ts`, `poolIndex.generated.ts` and `public/data/pools-<hash>.json`). A test fails if you forget.
- `players.json` is edited directly. `scripts/data/gen-players.mjs` is out of date (it has 252 of the players): running it would drop the rest.
- Prettier skips this folder so the JSON stays as the generators write it.
