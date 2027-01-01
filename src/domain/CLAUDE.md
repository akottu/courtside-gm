# src/domain/: game rules

Pure TypeScript: the draft, CPU bidding, the simulation, chemistry, modes, ratings, coins, missions, achievements, recaps. The same code runs in the browser, on the server and in tests.

**May import:** other `domain/` files, `content/` (static data). `import type` from React is allowed for style types.
**Never:** React, Next, Supabase, `fetch`, `process.env`, `server-only`, or anything in `components/`, `hooks/`, `data/`, `server/`, `app/`. ESLint enforces this.

## Rules

- **Take inputs, return outputs.** If a rule needs data from the database, the caller loads it and passes it in.
- **Randomness comes from `random(stream)` in `rng.ts`,** named for what the draw is for. Never `Math.random()` directly.
- **Seeding:** on the server and in tests, only inside `withSeed(seed, () => …)`. It's synchronous on purpose (an async callback is a type error and throws): a seed held across an `await` leaks into other requests. Do the awaits outside. The browser seeds the page's one game with `seedBrowserGame(seed)`, which does nothing on the server.
- **No hidden time.** Take `now` as an argument.
- **Test it.** New rules get a test in `tests/`.
- **A family of variants is an interface with a registry** (`modes/catalog.ts` is the model): each variant implements it, callers use the interface, and no code outside a mode's files branches on which mode it is (architecture-standards §8).
- **Constants live with their rule** (`draft/draftRules.ts`, `progression/coins.ts`) and the UI reads them; never retype a number in UI copy.

## Folders

| Folder | Holds |
|---|---|
| `players/` | Players, pools, categories, tiers, team and jersey colors, the generated pool data |
| `draft/` | Draft state, rules, position penalties, chemistry |
| `cpu/` | CPU levels, bidding brains, tuning, CPU-vs-CPU arena |
| `simulation/` | Series simulation, box scores, stats, luck |
| `modes/` | Each alternative mode's rules, and how mode games are saved (`modeRecord.ts`) |
| `pvp/` | Head-to-head and group engines, ratings, bots |
| `progression/` | Achievements, missions, coins, cosmetics, pool unlocks, daily themes, weekly challenge, daily poll |
| `recap/` | Series narratives and recap templates |
| `account/`, `site/` | GM names; the funnel report |
| `types.ts`, `gameRecord.ts`, `rng.ts`, `ids.ts`, `ordinal.ts` | Shared types, the saved-game shape, seeded randomness, the row-id (UUID) check, places as 1st/2nd/3rd |

## Example (illustrative)

```ts
// A rule reads its numbers from the constants and takes everything else as arguments.
export function gameReward(won: boolean): number {
  return won ? COINS.CPU_WIN : COINS.CPU_LOSS; // progression/coins.ts
}
```
