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
