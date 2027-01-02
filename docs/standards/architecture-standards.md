# Architecture standards

How Courtside GM is layered, what each layer may depend on, and where new code goes.

Status: the code is in these folders (Phase 4, 2026-11-28), and ESLint enforces the import rules. Each layer folder has a CLAUDE.md with its own rules. Known gaps are tracked in [violations.md](violations.md).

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

**Enforced by ESLint** (`@typescript-eslint/no-restricted-imports` in `.eslintrc.json`): each layer lists the folders it may not import, and `../` imports are not allowed, so every cross-folder import is an `@/…` path the rule can check. Exceptions:

- Server-rendered pages and layouts may import `server/`; `import "server-only"` makes the build fail if a browser file does.
- `server/` and API routes may import `data/` queries that take a client (e.g. `gameRecords.ts`), never the browser's `data/supabase.ts`.
- UI may call `data/track` and `data/reportError` (fire-and-forget telemetry).
- Files that still call `data/` from UI are listed in `.eslintrc.json`; remove a file from the list when it's fixed (Phases 5–6). Never add one.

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
| `/api/track` | Anonymous funnel events | Writes to a server-only table; fixed event shape |
| `/api/client-error` | Browser crash reports | 4 KB body cap; only writes to the server log |
| `/api/poll` | Signed-out visitors can vote in the daily poll | One vote per account or browser id. A browser id is self-chosen, so votes can be stuffed; acceptable for a fun poll, not for anything that grants value |
| `/api/franchise` (GET) | Public power rankings on the home page | Read-only, cached at the edge for 60 s. `POST` requires sign-in |
| `/api/recap` | AI recap for signed-out players too | Payload validated to a fixed shape; per-caller limit (4/min, 40/day) kept in one server instance's memory, so the real ceiling is the Anthropic account spend limit |
| `/api/unsubscribe` | Opened from an email | HMAC-signed link |
| `/api/group/guest` | Guests join group drafts without an account | Rejoin code derived by HMAC from the guest id |
| `/api/challenges` (POST) | Guests make "beat my lineup" challenges too, the main way a result is shared | 8 KB body; a real pool and roster, rebuilt from the player data (src/domain/pvp/lineupChallenge); 10 a minute and 200 a day per caller (one instance's memory) |
| `/api/challenges/[id]/attempts` (POST) | Guests take challenges too | The same checks, players only from the challenge's pool, one try per signed-in player, CHALLENGE_MAX_ATTEMPTS per challenge |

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

| You're adding… | Folder |
|---|---|
| A route / page | `src/app/<route>/page.tsx` |
| An API endpoint or cron job | `src/app/api/<name>/route.ts` |
| A visual component | `src/components/<feature>/` |
| A shared label, button, card, board row (anything with a look) | `src/components/kit/` (react-standards §12) |
| A React hook or context | `src/hooks/` |
| A game rule (pure function) | `src/domain/<feature>/` |
| A browser call to Supabase, `/api/*` or browser storage | `src/data/` |
| Code using secrets or the admin client | `src/server/` (starts with `import "server-only"`) |
| A table, policy or database function | `db/schema/<area>.sql` + `db/changes/<date>-…sql` |
| Static game data | `src/content/` (then run `scripts/data/build-pool-data.ts` for pools) |
| Page metadata helpers | `src/app/_shared/` |
| A data generator, CPU tuning tool, one-off maintenance script | `scripts/data/`, `scripts/cpu/`, `scripts/ops/` |
| A test | `tests/` (browser checks in `tests/e2e/`) |

Decision guide for a new function:

1. Does it need React? → hook (state) or component (display).
2. Does it need secrets, the admin client, email or AI? → server.
3. Does it talk to Supabase or `/api/*` from the browser? → data access.
4. Otherwise it's a rule → domain. Keep it pure and test it.

---

## 6. Folder map

```
src/
  app/          pages, layouts, API routes (app/api/), metadata helpers (app/_shared/)
  components/   kit (the UI kit), ui, site, draft, results, play, group, home, social, profile, progression, …
  hooks/        AuthContext, GameContext, AchievementsContext, use*.ts, match/group hooks
  data/         supabase (browser client), gameRecords, modeSave, lineupChallenges, homeLoaders, track, …
  server/       apiServer, supabaseAdmin, rewards, matchServer, group*, franchiseServer, email, AI, share/
  domain/       players, draft, cpu, simulation, modes, pvp, progression, recap, account, site
  content/      players.json, pools/, devNotes, site
db/             schema/, changes/, seed/, tools/, DESIGN.md
scripts/        data/, cpu/, ops/
tests/          unit tests; e2e/ browser checks
```

---

## 7. One source of truth

Every fact lives in exactly one place and everything else imports it: a game number (`STARTING_BUDGET`), a label ("Weekly Challenge"), a rule (who wins a tie), a look (the eyebrow style), a route (`RULES_HREF`). A second copy is a bug even while the two agree, because the next change will only reach one of them.

- Before writing something, search for it. If it exists, import it; if it nearly fits, extend it.
- Duplication is measured (jscpd, `npm run measures`; section 10). It may not grow.

## 8. Sharing behaviour: composition and interfaces

- **No class inheritance.** `extends` is only for `Error` subclasses (`HttpError`, `MatchRuleError`). Components, hooks and domain code share behaviour by composition: a component takes `children` or named slots, a hook calls other hooks, a function takes the pieces it needs as arguments.
- **A family of variants is an interface in `domain/`** with one implementation per variant and a registry from id to implementation. `MODE_CATALOG` (`domain/modes/catalog.ts`) is the model: each mode describes itself there, and screens list modes from it rather than naming them. `MODE_ENGINES` (`domain/modes/modeEngines.ts`) does the same for how a rated mode runs: its deal, budgets, start, strength and series, typed so a mode without an entry doesn't compile.
- **Callers depend on the interface, not the variant.** No `if (mode === "blacktop")` outside that mode's own files: the difference becomes a field or a function on the interface. The count is measured (`modeBranches`, section 10; `npm run measures -- --code --files` lists them by file) and may only go down.
- **Adding a variant** (a mode now, a sport later) means implementing the interface and registering it, with no edits to the screens that use it.

## 9. Every folder explains itself

- **Each source folder has a CLAUDE.md** saying what the folder is responsible for, what it may import, and a table naming every file (or a named group of files) and what it holds. Someone new reads the folder's doc, not the code, to find where a thing lives.
- The root [README.md](../../README.md) is the map: what the game is, how to run it, the layers, and which doc to read for what.
- **Checked in CI** (`tests/config/folderDocs.test.ts`): every folder under `src/components`, `src/domain`, `src/server`, `src/hooks`, `src/data` and `src/content` that holds code has a doc; every file name a doc mentions exists; every file in a folder is named in its doc. Folders not there yet are listed in the test, and the lists only shrink.
- Change the doc in the same PR as the code it describes.

## 10. The numbers the code is held to

Each one is measured and has a floor or a ceiling in [`measures.json`](../../measures.json) that only moves the good way ("ratchets"). `npm run check` (run before every push) fails when a measure is worse than its limit, and also when one has clearly improved and its limit wasn't moved with it: run `npm run measures -- --write` and commit `measures.json` in the same PR. CI's quick check runs the measures read from the code (`npm run measures -- --code`, about 8 s); the coverage floors stay in `npm run check`, since the coverage run would add about 75 s to every CI push. Writing never lowers a limit. The scripts are in `scripts/measures/` (its CLAUDE.md names each file).

| Measure (`measures.json` name) | Limit | How it's measured | Baseline (2027-01-02) |
|---|---|---|---|
| Coverage per layer: files a test reaches, lines, branches, functions (`coverage.<layer>.*`) | floor | `npm run test:coverage`: the tests with V8's coverage, over every file in `src/` (below) | floors: domain 100 / 97.8 / 88.1 / 95.8; all of `src/` 24.2 / 38.1 / 29.4 / 44.1; components 3.2 / 0.6 / 0.2 / 0.4; hooks 2.6 / 0.8 / 0.3 / 1.8; server 13.4 / 2.8 / 1.4 / 2.7, re-based by hand to 13.4 / 0.7 / 0.2 / 1.0 when the bots' game code (its tested lines) moved from `server/botGames.ts` to `domain/pvp/` (2027-01-02; coverage of all of `src/` rose) |
| Actions in the test inventory missing a tested path (`inventory.actionsMissingAPath`) | ceiling | the summary of `tests/INVENTORY.md` (testing-standards §7) | 115 of 1,211 |
| Mode branches outside a mode's files (`modeBranches`) | ceiling | a `===`/`!==`/`case` on a name ending in `mode`/`Mode`/`modeId` (or a mode's `.id`) against a string, outside that mode's own files (section 8) | 265; 311 once a mode's `.id` counted too (2027-01-02) |
| Components over 250 lines, pages over 300, files over 400 (`size.*`) | ceiling | line counts (react-standards §1, coding-standards §4) | 16, 12, 46 |
| Duplication: clones and % of lines (`duplication.*`) | ceiling | jscpd 4 with `.jscpd.json` (TypeScript in `src/`, generated files left out) | 237 clones, 3.01% of lines (ceiling 3.1) |
| Layer exceptions in `.eslintrc.json` (`lint.layerExceptions`) and `eslint-disable` comments (`lint.disableComments`) | ceiling | files named one by one in an override; comments in `src/` | 30; 20 |
| Files not yet on the UI kit (`kit.exceptionFiles`) and the strings in them that set a font or size (`kit.handStyledStrings`) | ceiling | the kit's lint rule in `.eslintrc.json` and its exceptions list (react-standards §12) | 251; 1,757 |
| Colours written into UI code instead of the kit's tokens (`colors.hardCoded`) | ceiling | palette classes (`text-neutral-400`, `bg-white/5`, `border-brand-500`), hex values and colour functions in strings, in `components/` (not `kit/`) and `app/` (not the API or share images): `scripts/measures/hardCodedColors.ts` (react-standards §12, "Light and dark") | 4,049 (2027-01-02) |
| Open violations (`violations.open`) | ceiling | unticked items in [violations.md](violations.md) | 27 |
| Folders without a doc, or with one that misses files (`docs.*`) | ceiling | section 9 (`scripts/measures/folderDocs.ts`) | 26; 3 |
| Mutation score for `domain/` (`mutation.domain.score`) | floor | `npm run mutation` (by hand, never in CI; about an hour on 2 cores): a stable 1-in-8 sample of the mutants in `src/domain` (Stryker's main operators), each tried against the tests that execute it; `-- --write` records `tests/MUTATION.md` and the floor, which allows 0.5 of a point of noise | 65.5% (1,456 of 2,222 detected) |

**How coverage is counted.** What counts comes from each file's TypeScript (`scripts/measures/codePoints.ts`): every function with a body, every arm of a branch (both sides of `?:`, an `if`'s then and else, the right side of `&&`/`||`/`??`, each `case`, `catch` and loop body) and every line a statement starts on. Whether a test ran it comes from the raw V8 coverage of each test process, read back through the source map (`v8Coverage.ts`). A file no test loads counts in full, none of it covered, so leaving a file untested never makes coverage look better. A file of types alone (nothing to run; its imports are erased) isn't counted among the files. Only `npm test`'s tests count (unit, config, database, UI); the API tests and journeys reach `server/`, `app/api/` and the pages too, but they need Docker and don't run in the quick check. Coverage of the same code can differ by a few branches between runs (tests that draw players without a seed; violations.md, `getPool`), so a coverage floor allows 0.1 of a point either way before it fails or asks to be raised.
