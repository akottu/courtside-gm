# src/domain/: game rules

Pure TypeScript: the draft, CPU bidding, the simulation, chemistry, modes, ratings, coins, missions, achievements, recaps. The same code runs in the browser, on the server and in tests.

**May import:** other `domain/` files, `content/` (static data). `import type` from React is allowed for style types.
**Never:** React, Next, Supabase, `fetch`, `process.env`, `server-only`, or anything in `components/`, `hooks/`, `data/`, `server/`, `app/`. ESLint enforces this.

## Rules

- **Take inputs, return outputs.** If a rule needs data from the database, the caller loads it and passes it in.
- **No hidden time or randomness.** Take `now` or a seeded random function as an argument (`rng.ts`). The shared seed in `rng.ts` is a known gap (Phase 5).
- **Test it.** New rules get a test in `tests/`.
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
| `types.ts`, `gameRecord.ts`, `rng.ts` | Shared types, the saved-game shape, seeded randomness |

## Example (illustrative)

```ts
// A rule reads its numbers from the constants and takes everything else as arguments.
export function gameReward(won: boolean): number {
  return won ? COINS.CPU_WIN : COINS.CPU_LOSS; // progression/coins.ts
}
```
