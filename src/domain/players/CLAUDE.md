# src/domain/players/: players, pools and jerseys

Who can be drafted and how they look: the pools (read from the generated pool data), each player's version in a pool, rating tiers, team colours and the jersey art. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`).

**The pool data** comes from `src/content/pools/*.json` through `scripts/data/build-pool-data.ts`, which writes the three `*.generated.ts` files here (never edit them by hand; a test fails if they're stale). Browsers don't get the data in a page's JavaScript: they fetch it (`POOL_DATA_URL`) and hand it to `setPoolData`, which is what `<PoolDataGate>` waits for.

## Pools

| File | Holds |
|---|---|
| `pools.ts` | Reading a pool: `getPool`, its entries and versions, drawing a draft's pool, pool names and sizes, `isValidPoolId`, looking players up by id, and player search (`poolHasPlayer`, `searchText`) |
| `poolData.ts` | Every pool's entries from the compact data, expanded one pool at a time when first used; where a browser hands the fetched data over |
| `poolCodec.ts` | The compact form of the pool files, shared by the generator and `poolData.ts` |
| `poolData.generated.ts` | Generated: all the pool data, as JSON in a string (the server, tests and scripts read this) |
| `poolIndex.generated.ts` | Generated: pool ids in order, their sizes and ceilings, and the browsers' data file name |
| `jerseyIndex.generated.ts` | Generated: every jersey in the pools and who wore it |
| `categories.ts` | The pool categories, a player as he appears in a given pool (his jersey and rating there), shuffling and drawing a draft's players |
| `poolGroups.ts` | `POOL_GROUPS`: every pool, grouped by type in display order, behind the vs CPU pool browser and the profile's Pools tab |
| `poolPages.ts` | The public pool pages (`/pools`, `/pools/[id]`): the real-NBA pools and their players |
| `poolCeiling.ts` | A pool's ceiling: the average of its best few players |
| `randomPool.ts` | Pools big enough to play (`viablePools`) and picking one at random |
| `stablePools.ts` | A fixed list of big pools for anything that picks a pool from a seed and must keep picking the same one |
| `families.ts` | The family pools (brothers, fathers and sons) and their real pairs |
| `directory.ts` | Every player with a real season, once, with how well known he is |
| `tenure.ts` | Who really played together: each player's stints, read from his season versions in every pool |

## How a player looks

| File | Holds |
|---|---|
| `tiers.ts` | The colour band (metal) a rating falls in, and its gradient |
| `cardAccolades.ts` | A player's awards as a card shows them ("ROTY", "2x 6MOY") |
| `names.ts` | A surname for a tight spot (suffixes like "Sr." skipped) |
| `teamColors.ts` | Each team's colours, and a player's |
| `jerseyColors.ts` | A jersey's colours and palette, and a coach's suit |
| `jerseyDesigns.ts` | Each current team's signature jersey detail (stripes, panels, fades) |
| `jerseyEras.ts` | Every team's kits by era, and which era a season falls in |
| `jerseyErasOther.ts` | The kits of teams outside the main list (`OTHER_TEAM_KITS`) |
| `jerseyCatalog.ts` | Every jersey a player can be shown in: one per player, team and number |
| `jerseyAvatar.ts` | Jerseys as profile avatars: their keys and the players they belong to |
