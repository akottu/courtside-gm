# Standards violations

Places where today's code breaks the [architecture](architecture-standards.md), [coding](coding-standards.md) and [React](react-standards.md) standards. Recounted on `main` on 2026-11-28 (after Phases 0 and 1 and the new-modes work). Each item names the `fixes.md` phase that fixes it.

Don't fix these opportunistically inside unrelated changes; each is fixed in its phase so changes stay reviewable. Do avoid adding new ones.

## Layering (architecture)

- [ ] **UI imports the database client.** 34 page and component files import `@/lib/supabase` (some query inline, some pass it to save helpers). Target: components call hooks; hooks call `data/`. Phase 4–6.
  Examples: `app/group/[id]/page.tsx`, `app/play/cpu/page.tsx`, `src/components/play/AlternativeModes.tsx`, `src/components/social/GlobalChat.tsx`, `src/components/results/GameSaveIndicator.tsx`, `src/components/social/FriendsList.tsx`, `components/home/GmOfTheDay.tsx`.
- [ ] **Hooks query Supabase themselves** instead of calling the data layer: `useFriends`, `useChat`, `useNotifications`, `usePresence`, `usePendingChallenges`, `useOnline`, `useWins`, `useCoins`, `useStreak`, `useCpuRatings`, `AuthContext`, `AchievementsContext` (12). Phase 4.
- [ ] **`lib/` mixes every layer** (129 files: hooks, data access, server code, domain rules). Phase 4 splits it (map in architecture-standards §6).
- [ ] **Server modules without `import "server-only"`:** `matchServer`, `groupServer`, `groupGauntletServer`, `groupPlayoffServer`, `groupOps`, `groupCron`, `botTick`, `bots`, `recapAI`, `serverPoolCheck`, `homeLoaders` (used by both sides; split it). New server files (`franchiseServer`, `leaderboardPayouts`) do have it. Phase 4.
- [ ] **Mixed files:** `cpuRating.ts` says "server only" but components import its types; `recapLock.ts` is a hook without the `use` file name. Phase 4.
- [ ] **A page imports another page:** `app/u/[username]/page.tsx` imports `app/profile/[id]/page`. Phase 6.
- [ ] **Game logic inside API routes:** `app/api/tournament/route.ts` (tournament resolution, CPU bids, seeded pool). Phase 5.
- [ ] **Layer inversions:** `gameRecords.ts` imports a type from the `useSeriesRecap` hook; `AchievementsContext.tsx` exports UI (`RewardPreview`); `AuthContext` exports string helpers. Phase 4.
- [ ] **Circular import:** `draft → cpu → groupDraft → draft`. Phase 5.
- [ ] **Module-level random state:** `src/domain/rng.ts` holds a global seed shared across server requests; `cpuArena` and the bot games set it with `setSeed`. Phase 5.

## Trust and data

- [ ] **CPU and mode game results come from the browser** (`gameRecords.ts`, `modeSave.ts` insert client-computed results). Coin caps limit the damage. Phase 5.1.
- [ ] **Cosmetic purchases** check price on the server but achievement eligibility only in the browser. Phase 5.1.
- [ ] Low-risk database items deferred from Phase 0: public read of profile coins and email setting; chat display names come from the client; `get_friends(for_user)` returns any player's list. See [db/DESIGN.md](../../db/DESIGN.md) §7.
- [ ] **`group_members` is readable by everyone** in production (names, seats, guest ids). Review with the group pages. Phase 5.
- [ ] **Tournament CPU winners can't be saved:** `daily_tournaments.winner_id` is a uuid but CPU ids look like `cpu-3`. Fix before tournaments ship.
- [ ] **One route builds its own admin client:** `app/api/tournament/route.ts` calls `createClient` instead of `getAdminClient()`. Phase 5.
- [ ] **Environment variables read outside a config module:** 20 files. Phase 5.
- [ ] **Queries that can exceed 1,000 rows without paging** (daily email, streak reminder). Phase 5.

## Code quality (coding)

- [ ] **Silent failures:** 39 `.catch(() => {})` / empty `catch {}`. Phase 5 (logger) and as files are touched.
- [ ] **Unstructured logging:** 35 `console.*` calls. Phase 5.
- [ ] **Very large files:** `src/domain/progression/achievements.ts` (3,810 lines), `src/server/matchServer.ts` (1,161), `app/group/[id]/page.tsx` (1,152), `app/match/[id]/page.tsx` (967), `src/components/play/AlternativeModes.tsx` (901), `src/server/groupOps.ts` (821), `src/domain/draft/draft.ts` (809), `src/domain/cpu/cpu.ts` (804), `src/domain/progression/missions.ts` (753), `app/playoff-run/page.tsx` (719), `app/play/cpu/page.tsx` (666), `src/domain/progression/poolUnlocks.ts` (659), `components/group/GroupGauntlet.tsx` (623). Phase 5.
- [ ] **Confusing names:** `challenge.ts` (weekly challenge) vs `challenges.ts` ("beat my lineup"); `src/components/draft/DraftBudgetBar.tsx` is the draft budget bar. Phase 4.
- [ ] **Eastern-time math repeated:** 9 files compute the Eastern day themselves (`America/New_York`) instead of using `currentDay()`: `challenge`, `dailyPoll`, `rewards`, `useStreak`, `funnelReport`, `franchise`, `homeLoaders`, `dailyThemes`, `app/api/tournament/route.ts`. Phase 5.
- [ ] **Hardcoded rule text:** `DraftTutorial.tsx` states "$25", "5 roster spots", "best-of-7" instead of reading the constants. Phase 6.
- [ ] **Pool id lists repeated** in several pages and components. Phase 6.
- [ ] **Untested domain code:** `cpu`, `chemistry`, `positionPenalty`, `coins`, `missions`, `draftRules`, `fullGm`, `blacktop`, `boxScore`, `tiers`, `stats`, `cpuBrain`, `cpuArena`, `dailyPoll` and others. (New tests exist for franchise, luck/rating, new modes and pool data.) Phase 7.

## React

- [x] ~~No `error.tsx`, `not-found.tsx` or `global-error.tsx`~~: added at the app root (with crash reporting to `/api/client-error`).
- [ ] **No `loading.tsx` anywhere,** and no route-level `error.tsx` for the game and group pages (they fall back to the root one). Phase 6.
- [ ] **Client pages:** 31 of 39 pages are client components, so metadata is set by a `layout.tsx` beside each one (via `src/app/_shared/seo.ts`). The new pages (`pools`, `privacy`, `terms`, `how-to-play`, home) are server components. Phase 6.
- [ ] **Full-page navigation:** 38 `window.location.href = …` assignments, in `results`, `game/[id]`, `play/cpu` and every mode page (`blacktop`, `career`, `deficit`, `downhill`, `falling-price`, `full-gm`, `gauntlet`, `mystery`, `nomination`, `package-deal`, `playoff-run`, `sealed-list`, `second-price`, `sunk-cost`, `x-factor`) plus `src/components/play/AlternativeModes.tsx`, `src/components/profile/DeleteAccount.tsx` and `components/draft/ModeResults.tsx`. (After sign-out or account deletion a full reload is fine; say so in a comment.) Phase 6.
- [ ] **Header repeated by hand:** `<SiteHeader />` rendered 38 times across pages instead of in a layout. Phase 6.
- [ ] **Async effects without cancellation** and search boxes without debounce (e.g. `InviteByName`, `FriendsList`). Phase 6.
- [ ] **Duplicated UI pieces:** button class constants and local `Shell` wrappers in the group and match pages; copy-to-clipboard logic in several components. Phase 6.
- [ ] **Unlabeled inputs:** 12 of 15 `<input>` elements have no label or `aria-label`. Phase 6.
- [ ] **Not real dialogs:** `DraftTutorial`, `OnboardingOverlay`. `window.prompt` used as a clipboard fallback (`ShareButton`, `CopyScoreBlock`). Phase 6.
- [ ] **18 `eslint-disable` comments,** some without a reason. Phase 6.

## Styling

- [ ] **412 arbitrary font sizes** (`text-[11px]` etc.). Phase 6.
- [ ] **Hardcoded background color** `bg-[#0a0a0a]` (4) instead of the `background` token; no `brand`/`surface` tokens. Phase 6.
- [ ] **Ad-hoc z-index values** (e.g. `z-[9998]`). Phase 6.
