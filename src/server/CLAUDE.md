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
