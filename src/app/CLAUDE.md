# src/app/: pages and API routes

Next.js App Router. A folder is a URL: `app/profile/page.tsx` is `/profile`; `app/api/purchase/route.ts` is `POST /api/purchase`.

**`(site)/`** is a route group (not part of the URL): `app/(site)/profile/page.tsx` is still `/profile`. Its `layout.tsx` renders the site header, so pages inside it don't. Draft screens, `match/`, `group/` and `results/` stay outside because they hide the header during a draft.

## Pages (`page.tsx`, `layout.tsx`, images)

**May import:** `components/`, `hooks/`, `domain/`, `content/`, `app/_shared/` (metadata helpers), `data/track`.
**Server-rendered files** (no `"use client"`: layouts, Open Graph images, the home page) may also use `server/`.
**Never:** other `data/` files (pages listed in `.eslintrc.json` still do; Phases 5–6), other pages (shared content becomes a component).

- Pages are thin: assemble components, export `metadata` (via `app/_shared/seo.ts`).
- **A page that uses players** (drafts, puzzles, results) is wrapped in `<PoolDataGate>` in its layout: the pool data loads as a file, not with the page's JavaScript. In development, a page that reads players without it logs `[pool data] … wrap it in <PoolDataGate>`.
- Prefer server components; add `"use client"` only where the page needs state.
- See [docs/standards/react-standards.md](../../docs/standards/react-standards.md).

## API routes (`app/api/**/route.ts`)

**May import:** `server/`, `domain/`, `content/`, `data/` queries that take a client.
**Never:** `components/`, `hooks/`, the browser's Supabase client.

- Authenticate first (`authedUser`, `requireAdmin`, `cronAuthError`, or the guest token), then validate every input, call `server/`, respond.
- Errors are `{ error }` with a real HTTP status.
- **Light and on demand** (root CLAUDE.md "Free-plan limits"): a route answers one request; no route is called on a timer, by a cron or by a database job. Vercel's CPU allowance is small, and going over it pauses the site.
- A route that needs no sign-in must be listed, with its reason, in docs/standards/architecture-standards.md §2.

```ts
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    // validate the body, call server/, return JSON
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
```
