# src/data/: data access

Every call from the browser to Supabase, to our `/api/*` routes, or to browser storage. Hooks call these; the UI doesn't.

**May import:** `domain/` (types and pure helpers), other `data/` files.
**Never:** React, `components/`, `hooks/`, `server/`. ESLint enforces this.

## Rules

- **Functions, not state.** A data function fetches or saves and returns the result; React state belongs in `hooks/`.
- **Take the client as an argument** (`client: SupabaseClient`) when the server could reuse the query (`gameRecords.ts`, `homeLoaders.ts`). Server code may import those; it may not import `supabase.ts` or `getAccessToken.ts`, which are the browser's.
- **Return errors, don't hide them:** `{ ok: false, error }` or throw; never a silent `catch {}`.
- **Calls to our API** send the Bearer token with `postAsUser` / `getAccessToken`; a route open to guests too uses `postAsCaller` (the token when signed in, none otherwise).
- `track.ts` and `reportError.ts` are fire-and-forget telemetry; components may call them directly.

## Example

```ts
// data/gameRecords.ts
export async function fetchGameById(client: SupabaseClient, id: string): Promise<GameRecord | null> {
  const { data, error } = await client.from("games").select("*").eq("id", id).single();
  return error || !data ? null : (data as GameRecord);
}
```

## Files

**Clients and plumbing**

| File | Holds |
|---|---|
| `supabase.ts` | The browser's Supabase client (`supabase`, `isSupabaseConfigured`); browser only |
| `getAccessToken.ts` | The signed-in player's access token, and `postAsUser` / `postAsCaller` for our API; browser only |
| `poolData.ts` | Fetching the pool data file once and handing it to `domain/players/poolData` (what `<PoolDataGate>` waits for) |
| `track.ts` | Funnel events (`/api/track`): the visitor id, a page's place, and each step tracked |
| `reportError.ts` | Sending a browser crash to `/api/client-error` |

**Games and history**

| File | Holds |
|---|---|
| `gameRecords.ts` | Saving a finished CPU game (`/api/games`), reading a game or a player's games, the CPU leaderboard; takes a client, so the server reuses it |
| `modeSave.ts` | Saving an alternative mode's game (Blacktop, Full GM, Gauntlet…) through the same route |
| `resignGame.ts` | Resigning an unfinished game against the CPU (saved as a loss, rated, forgotten) |
| `activeGame.ts` | The unfinished game this browser remembers, so a reload picks it up |
| `gameHistory.ts` | A player's latest games from this browser's copy plus whatever was played since |
| `lastSetup.ts` | The setups this browser played last, for the home page's Play and the New game screen; their links are `replayHref`'s (domain/modes/replay) |
| `soloRuns.ts` | `runStore`: a solo run kept in this browser between visits, and the best run (Gauntlet, Cinderella, Survivor) |
| `achievementEvents.ts` | Everything achievements are checked from: games, group games, Franchise centuries, saved unlocks |

**Profiles, coins and unlocks**

| File | Holds |
|---|---|
| `myProfile.ts` | The signed-in player's own profile (`get_my_profile`), shared by every caller |
| `profiles.ts` | Public profiles, avatars, mode ratings, looking a player up by username, searching players (escaped for PostgREST), the email setting |
| `purchases.ts` | Buying a pool (`/api/purchase`) |
| `modes.ts` | The player's mode statuses and buying a mode (`/api/modes`) |
| `missions.ts` | The player's missions and progress (`/api/missions`, which also pays finished ones) |
| `referral.ts` | Remembering `?ref=` through sign-in, and claiming it |
| `effectsSetting.ts` | This browser's effects setting (Full, Moments, Off) |
| `themeSetting.ts` | This browser's light or dark choice, and whether the light preview is on |
| `firstVisit.ts` | Whether this browser has been here, holds a sign-in, or has seen the how-to-play popup |

**Boards and the home page**

| File | Holds |
|---|---|
| `homeLoaders.ts` | The home page's public data (the daily board, the Franchise table, the seed), loaded the same way in the browser and on the server (takes a client) |
| `modeStandings.ts` | Each mode's standings and the player's place on them |
| `modeWeekBoard.ts` | The Daily Mode's boards and the player's own try |
| `modeWeekStart.ts` | Starting today's Daily Mode draft (`/api/mode-week`) and keeping its token |
| `weeklyFeatures.ts` | Last week's features, as saved by the bots job |
| `franchise.ts` | A finished Franchise month (standings, playoffs, champion) |
| `franchiseHistory.ts` | A GM's Franchise teams and where they finished |
| `adminActivity.ts`, `adminAnalytics.ts` | The admin reports (the routes check the caller is an admin) |

**Puzzles and challenges**

| File | Holds |
|---|---|
| `puzzleBoards.ts` | Starting today's puzzle (the database times the try) and reading a day's board, straight to Supabase |
| `puzzleDays.ts` | Which of today's puzzles this browser finished, and how |
| `dailyRatings.ts` | The rated result of a daily puzzle, as the server answers it |
| `perfectPuzzles.ts` | Sending a Perfect Team attempt and fetching the next puzzle |
| `beatTheNumber.ts`, `rescueJob.ts`, `higherLower.ts` | Sending a Power Golf, Rescue Job or Higher or Lower try (the server replays it); Higher or Lower's local best |
| `lineupChallenges.ts` | Making a "Beat my lineup" challenge, sending an attempt, reading one |
| `challengeStorage.ts` | What this browser remembers about challenges (a guest's name, the ones made here) |
