# src/server/: server code

Code that needs secrets or full database rights: the admin client, rewards and purchases, head-to-head and group engines' writes, email, AI, notifications, bots, share images. Called from `app/api/` routes and server-rendered pages.

**May import:** `domain/`, `content/`, other `server/` files, and `data/` queries that take a client.
**Never:** `components/`, `hooks/`, `data/supabase.ts`, `data/getAccessToken.ts`. ESLint enforces this.

## Rules

- **Every file starts with `import "server-only";`** so the build fails if browser code imports it.
- **The browser is not trusted.** Coins, prices, purchases, unlocks, ratings, admin status and "who is calling" are decided here. Identify the caller with `authedUser()` (or the guest token), never from a `userId` in the body.
- **Use `getAdminClient()`** for the database; don't create clients.
- **Mind the free plans** (root CLAUDE.md "Free-plan limits"). Server code called from an API route runs on Vercel, whose CPU allowance is small: one player's request at a time, no loops over everyone, no simulating many games. Batch and bot work (`botTick`, `botGames`, the backfill) runs from GitHub Actions (`scripts/bots/`).
- **Writes happen once:** a ledger with a primary key (`coin_awards`) or a version check (`.eq("version", n)`).
- **Errors:** throw `HttpError(status, message)`; the route turns it into `{ error }` with that status.

## Example (simplified from `franchiseServer.ts` `claimLot`)

```ts
import "server-only";
export async function claimLot(db: SupabaseClient, userId: string, lotId: string) {
  const { data } = await db.from("franchise_lots").update({ claimed_by: userId })
    .eq("id", lotId).is("claimed_by", null).select("id");
  if (!data?.length) throw new HttpError(409, "Someone got there first.");
}
```

## Files

**Shared plumbing**

| File | Holds |
|---|---|
| `supabaseAdmin.ts` | `getAdminClient()`: the one admin (service-role) client, cached |
| `supabaseServer.ts` | `createServiceClient()`: a second way to a service-role client, still used by the email crons, the backfill and `sendEmail.ts` (to fold into `getAdminClient` in refactor phase 3) |
| `apiServer.ts` | What every route uses: `HttpError`, `authedUser` / `optionalUser` (the caller from the Bearer token), `requireAdmin`, `cronAuthError`, reading a bid amount, a display name |
| `rateLimit.ts` | A per-caller limit kept in one instance's memory |
| `guestCode.ts` | A guest's rejoin code for a group (HMAC of the guest id) |
| `challengeRoute.ts` | The shared frame of the two challenge routes (guest or signed-in caller, size cap, rate limit, errors) |
| `notify.ts` | In-app notifications (fire-and-forget; titles without emoji) |
| `sendEmail.ts`, `emailTemplates.ts`, `unsubscribe.ts` | Sending a player an email (if they have it on), the emails' inline-styled HTML, and the signed one-click unsubscribe link |
| `recapAI.ts` | The AI series recap: the prompt from a series, and asking the model (null on any failure, so the template recap is used) |
| `gmTitles.ts` | The AI GM titles: the stats behind a title, the prompt, and regenerating a player's title |

**Coins, unlocks and the shop**

| File | Holds |
|---|---|
| `coinLedger.ts` | `grant`: one `coin_awards` row per award (so it's paid once) and the daily cap (`DAILY_COIN_CAP`) |
| `rewards.ts` | Coins for a finished CPU game, a puzzle and a group game; pool unlocks earned by winning |
| `shop.ts` | Buying a cosmetic: its price at a tier, checked and paid on the server |
| `serverPoolCheck.ts` | Which pools a player may play, and refusing a locked one (403) |
| `modeUnlocks.ts` | What a player has played by mode, whether a mode is open to them, and refusing a locked one; one-time keeps of played and earned modes |
| `referrals.ts` | Claiming an invite link for a new account (paid later, by `rewards.ts`) |
| `achievementsServer.ts` | Bringing a GM's achievements up to date from their games, saving and paying new ones |
| `missions.ts` | What a player played since a moment, as missions read it, and their missions' status |
| `leaderboardPayouts.ts` | Paying the Daily Draft, Weekly Challenge and weekly features boards when they close |
| `ratingPay.ts` | Paying the hour's rating boards |
| `weeklyFeatures.ts` | Working out last week's features once and saving them for the home page |

**Saving and rating games**

| File | Holds |
|---|---|
| `gameSave.ts` | Saving a finished CPU game from what the browser sent (only a result's columns; the server keeps the rating ones), refusing locked modes and pools |
| `cpuRating.ts` | Rated games against the CPU: which rating a game moves, rating it (and the CPU level's own rating), Playoff Runs |
| `dailyRatings.ts` | Rating a first try at a solo puzzle |
| `perfectPuzzles.ts` | Perfect Team's rated puzzles: the next one for a player, an attempt, a bot's try |
| `beatTheNumber.ts`, `higherLower.ts`, `rescueJob.ts` | The daily puzzles replayed on the server from the player's moves (the browser's result isn't trusted), kept for the day's board and rated |
| `lineupChallenges.ts` | Saving a "Beat my lineup" challenge and an attempt at one, rebuilt from the real players |
| `modeWeek.ts` | The Daily Mode: opening a try, linking the game it becomes, paying its boards |
| `openGames.ts` | The limit on games a player hosts that are still waiting for players |

**Head-to-head and groups**

| File | Holds |
|---|---|
| `matchServer.ts` | `handleMatch`: every head-to-head operation (`/api/match`), version-checked writes, and the bots joining and playing matches |
| `groupOps.ts` | `handleGroup`: every group operation (`/api/group`), guests, Online lobbies, a bot's sealed list |
| `groupServer.ts` | Reading and version-checked writing of a group, its seed and its mode's def (`groupDefOf`, from `domain/pvp/groupModes.ts`), and settling a finished one (ratings, places, coins, notifications) |
| `groupPlayoffServer.ts` | Playoff Run and Sealed List: playing sealed lists out and settling the bracket or round robin |
| `groupGauntletServer.ts` | Group Gauntlet: rounds, moves, eliminations and the finish |
| `groupGameSave.ts` | A finished group game saved as each player's own games |
| `groupInvites.ts` | Inviting players to a waiting group, and declining |
| `groupCron.ts` | Closing group games whose clock ran out with nobody around (the daily job) |
| `franchiseServer.ts` | The Franchise: the board (tidied by whoever looks first), claims, money, the league, the bots' front offices, finishing a month |

**The AI GMs (run from GitHub Actions, never a Vercel route on a timer)**

| File | Holds |
|---|---|
| `botTick.ts` | One pass of the bots' activity: whatever is due and not done (`scripts/bots/tick.ts`) |
| `botGames.ts` | Saving and rating a bot's game of a mode, as its entry in `BOT_MODE_PLAYS` (`domain/pvp/botModes.ts`) plays it; the bots' Daily Draft, Weekly Challenge and Daily Mode tries |
| `botDailies.ts` | A bot's daily rounds: the Daily Draft and the Weekly Challenge |
| `botWardrobe.ts` | A bot's shopping errand: buying and wearing what it picked |
| `botBackpay.ts` | Paying the bots for games played before bots were paid |

**Admin reports**

| File | Holds |
|---|---|
| `adminActivity.ts` | The admin Recent activity feed, read from every table a game can be in |
| `adminAnalytics.ts` | The admin analytics report for a run of Eastern days |

**Folders**

| Folder | Holds |
|---|---|
| `share/` | The link-preview cards' fonts, jersey lettering and match cards (its own CLAUDE.md) |
