# Architecture standards

How Courtside GM is layered, what each layer may depend on, and where new code goes.

Status: the layers below are the target. The code is moved into the target folders in Phase 4 of `fixes.md`. Until then, use the **current folders** (see "Current layout" below) but follow the layer rules for what a file may import and do. Known gaps are tracked in [violations.md](violations.md).

---

## 1. The layers

```
            ┌─────────────────────────────┐
 browser    │  Pages        app/          │  routing, page assembly
            │  UI           components/   │  display only
            │  State        hooks/        │  React state, contexts
            │  Data access  data/         │  browser → Supabase / our API
            └──────────────┬──────────────┘
                           │  fetch /api/*        Supabase (RLS)
            ┌──────────────▼──────────────┐
 server     │  API          app/api/      │  endpoints, cron, auth, validation
            │  Server       server/       │  admin DB, email, AI, rewards
            └──────────────┬──────────────┘
                           │
 shared     │  Domain       domain/       │  pure game rules, no I/O
 database   │  Database     db/           │  schema scripts, RLS, functions
```

| Layer | Target folder | Responsibility | May import |
|---|---|---|---|
| Pages | `src/app/` | Routes, layouts, metadata, assembling components | components, hooks, domain |
| UI | `src/components/` | Display. Data in through props, user actions out through callbacks | hooks, domain (types, pure helpers) |
| State | `src/hooks/` | React state, contexts, loading data for the UI | data, domain |
| Data access | `src/data/` | Every browser call to Supabase or to our `/api/*` routes | domain (types) |
| API | `src/app/api/` | HTTP endpoints and cron jobs: authenticate, validate, call server code, respond | server, domain |
| Server | `src/server/` | Code that needs secrets or full database rights: admin client, email, AI, rewards, notifications | domain, db |
| Domain | `src/domain/` | Game rules: draft, CPU bidding, simulation, chemistry, coins, missions, achievements | domain only (plus static content) |
| Database | `db/` | Schema scripts, RLS policies, database functions | — |

**Dependencies point down and inward only.** A layer never imports from a layer above it. In particular:

- **UI never touches the database.** No Supabase client in `components/` or pages; go through a hook, which goes through `data/`.
- **Domain is pure.** No React, no Supabase, no `fetch`, no `process.env`, no `Date.now()` or randomness that isn't passed in. Domain code runs the same in the browser, on the server and in tests.
- **Server code never reaches the browser.** Every server module starts with `import "server-only";` so the build fails if a browser file imports it.
- **Pages never import other pages.** Shared page content becomes a component.

These rules will be enforced by an ESLint boundaries rule in Phase 4.

---

## 2. Trust: what the server decides

The browser is not trusted. Anything the browser can do, a user can do by hand from the developer console, with any values. So:

| Decided by the server | Never trusted from the browser |
|---|---|
| Coins earned, coin balance, prices | Amounts, prices, costs |
| Purchases, pool unlocks, cosmetics owned | "I unlocked / bought X" |
| PvP and group results, ratings | Scores, winners, ratings of other players |
| Who is an admin (`admins` table) | Emails, names or flags in a request body |
| Who is calling (`authedUser`, guest token) | A `userId` sent in the request body |
| Notification wording and links | Titles, bodies or links for other users |

Rules:

1. **Identify the caller from their credentials,** never from the body. Signed-in users: `authedUser(db, request)` reads the Bearer token. Guests: `x-guest-id` + `x-guest-token`, checked against `guest_tokens`.
2. **Validate every input** on the server: type, range, length, membership (e.g. a bid's player must be in the pool). Drop what isn't valid.
3. **Admin routes** call `requireAdmin(db, request)`.
4. **Cron routes** start with `cronAuthError(request)`; a missing `CRON_SECRET` refuses every request.
5. **Writes with side effects happen once.** Use the `coin_awards` ledger pattern (a primary key on the award) or version-checked updates (`.eq("version", n)`) so a repeated or concurrent request can't apply twice.
6. **Rate- or count-limit** anything that sends email, spends AI tokens or grants value (e.g. `email_sends`, the daily coin cap).

Known remaining gap: CPU and mode game results are still computed in the browser and inserted directly. The coin rules cap what a fake result is worth; full server verification is Phase 5.1.

**Approved public endpoints** (no sign-in, by design). Any new public endpoint must be added here with the reason and what limits abuse:

| Endpoint | Why it's public | What limits abuse |
|---|---|---|
| `/api/bots/tick` | Keeps bot games moving | Only runs moves the bots already scheduled |
| `/api/track` | Anonymous funnel events | Writes to a server-only table; fixed event shape |
| `/api/client-error` | Browser crash reports | 4 KB body cap; only writes to the server log |
| `/api/poll` | Signed-out visitors can vote in the daily poll | One vote per account or browser id. A browser id is self-chosen, so votes can be stuffed; acceptable for a fun poll, not for anything that grants value |
| `/api/franchise` (GET) | Public power rankings on the home page | Read-only, cached at the edge for 60 s. `POST` requires sign-in |
| `/api/recap` | AI recap for signed-out players too | Payload validated to a fixed shape; per-caller limit (4/min, 40/day) kept in one server instance's memory, so the real ceiling is the Anthropic account spend limit |
| `/api/unsubscribe` | Opened from an email | HMAC-signed link |
| `/api/group/guest` | Guests join group drafts without an account | Rejoin code derived by HMAC from the guest id |

---

## 3. The database layer

- **Every table has RLS enabled.** A table only the server uses gets RLS with **no policies** (the service role bypasses RLS; browsers get nothing).
- **Policies are as narrow as the app needs.** Prefer column-level grants (`grant update (col, ...)`) over "update own row" when only some columns are player-editable.
- **`SECURITY DEFINER` functions** pin `search_path`, check the caller inside the function (`auth.uid()`), and are revoked from `public`/`anon`/`authenticated` unless the browser must call them.
- **Schema scripts** live in `db/schema/` (one file per area, the database as it is), with dated scripts for production in `db/changes/`. They are safe to re-run and documented in [db/DESIGN.md](../../db/DESIGN.md). Rules: [db/CLAUDE.md](../../db/CLAUDE.md).
- Terminology: these are **schema scripts** or **schema changes**. In this project "migration" means only moving a database to another environment or database system.

---

## 4. Configuration and secrets

- Secrets (`SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `CRON_SECRET`) are read **only in server code**. Anything prefixed `NEXT_PUBLIC_` is visible to every visitor.
- New environment variables are added to `.env.local.example` with a comment.
- Target (Phase 5): one `server/config.ts` reads and validates all environment variables; nothing else reads `process.env`. Until then, reuse the existing helpers (`getAdminClient`, `sendEmailToUser`, `writeRecap`) instead of reading env vars again.

---

## 5. Where new code goes

| You're adding… | Current folder (until Phase 4) | Target folder |
|---|---|---|
| A route / page | `app/<route>/page.tsx` | `src/app/<route>/page.tsx` |
| An API endpoint or cron job | `app/api/<name>/route.ts` | `src/app/api/<name>/route.ts` |
| A visual component | `components/` (feature subfolder if one exists) | `src/components/<feature>/` |
| A shared button, modal, layout piece | `src/components/ui/index.tsx` | `src/components/ui/` |
| A React hook or context | `lib/use<Name>.ts`, `lib/<Name>Context.tsx` | `src/hooks/` |
| A game rule (pure function) | `lib/<topic>.ts` | `src/domain/<feature>/` |
| A browser call to Supabase or `/api/*` | `lib/<name>Client.ts` or a hook | `src/data/` |
| Code using secrets or the admin client | `lib/<name>Server.ts` with `import "server-only"` | `src/server/` |
| A table, policy or database function | `db/schema/<area>.sql` + `db/changes/<date>-…sql` | same |
| Static game data | `data/` (then run `scripts/data/build-pool-data.ts` for pools) | `src/content/` |
| Page metadata, site facts | `src/app/_shared/seo.ts`, `src/content/site.ts` | `src/app/_shared/` |

Decision guide for a new function:

1. Does it need React? → hook (state) or component (display).
2. Does it need secrets, the admin client, email or AI? → server.
3. Does it talk to Supabase or `/api/*` from the browser? → data access.
4. Otherwise it's a rule → domain. Keep it pure and test it.

---

## 6. Current layout → target layout

`lib/` mixes every layer today. Initial assignment (confirmed file by file during Phase 4):

| Target | Files in `lib/` today |
|---|---|
| **hooks/** | `use*.ts`, `AuthContext.tsx`, `GameContext.tsx`, `AchievementsContext.tsx`, `sitePresence.tsx`, `recapLock.ts` |
| **data/** | `supabase.ts`, `getAccessToken.ts`, `matchClient.ts`, `groupClient.ts`, `gameRecords.ts`, `modeSave.ts`, `savedGame.ts`, `challenges.ts`, `track.ts`, `reportError.ts`, `homeLoaders.ts` (takes a client, used by the server-rendered home page and by components) |
| **server/** | `apiServer.ts`, `supabaseAdmin.ts`, `supabaseServer.ts`, `sendEmail.ts`, `emailTemplates.ts`, `notify.ts`, `unsubscribe.ts`, `guestCode.ts`, `gmTitles.ts`, `rewards.ts`, `recapAI.ts`, `*Server.ts`, `groupOps.ts`, `groupCron.ts`, `botTick.ts`, `bots.ts`, `botGames.ts`, `serverPoolCheck.ts`, `franchiseServer.ts`, `leaderboardPayouts.ts`, `share/matchCards.ts`; `cpuRating.ts` (split: its types go to domain, since components import them) |
| **domain/** | everything else: `draft`, `draftRules`, `cpu`, `simulation`, `chemistry`, `positionPenalty`, `boxScore`, `stats`, `pvp`, `pvpEngine`, `groupDraft`, `groupGauntlet`, `fullGm`, `blacktop`, `mystery`, `xfactor`, `packageDeal`, `franchise`, `dailyPoll`, `rating`, `luck`, `cpuArena`, `cpuBrain`, `groupBrain`, `mysteryBrain`, `cpuTuning`, `poolData`, `poolCodec`, `coins`, `missions`, `achievements`, `poolUnlocks`, `pools`, `categories`, `tiers`, `rng`, `narrative`, `recapTemplates`, `types`, … |

Planned domain feature folders (Phase 5): `players`, `draft`, `cpu`, `simulation`, `modes`, `pvp`, `group`, `progression`, `recap`, `shared`.
