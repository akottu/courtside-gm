# Standards violations

Places where today's code breaks the [architecture](architecture-standards.md), [coding](coding-standards.md) and [React](react-standards.md) standards. Recounted on 2026-11-28 after Phase 4 (paths are the new `src/` paths). Each item names the `fixes.md` phase that fixes it.

Don't fix these opportunistically inside unrelated changes; each is fixed in its phase so changes stay reviewable. Do avoid adding new ones.

## Layering (architecture)

- [ ] **UI calls the data layer directly.** 37 files (27 components, 10 pages; down from 47 in Phase 6) import `src/data/` (mostly the Supabase client) instead of going through a hook. They're listed as exceptions in `.eslintrc.json`, so no new ones can be added; remove each from the list as it's fixed. Phases 5–6.
  Examples: `src/app/group/[id]/page.tsx`, `src/app/play/cpu/page.tsx`, `src/components/play/AlternativeModes.tsx`, `src/components/social/GlobalChat.tsx`, `src/components/results/GameSaveIndicator.tsx`.
- [ ] **Hooks query Supabase themselves** instead of calling the data layer: `useFriends`, `useChat`, `useNotifications`, `usePresence`, `usePendingChallenges`, `useOnline`, `useWins`, `useCoins`, `useStreak`, `useCpuRatings`, `AuthContext`, `AchievementsContext` (12), and the `matchClient` / `groupClient` hooks. Phase 5.
- [x] ~~`lib/` mixes every layer~~: split into `src/domain`, `src/server`, `src/data`, `src/hooks`, `src/content` (Phase 4).
- [x] ~~Server modules without `import "server-only"`~~: every file in `src/server/` has it (Phase 4).
- [x] ~~Mixed files~~: `gameRecords`, `modeSave` and `cpuRating` split into a `domain/` part and a `data/`/`server/` part (Phase 4).
- [ ] **Hook file names:** `recapLock.ts`, `gameOrigin.ts`, `matchClient.ts`, `groupClient.ts` and `sitePresence.tsx` hold hooks but aren't named `use…`. Phase 5.
- [x] ~~A page imports another page~~: both profile pages render `components/profile/ProfileView` (Phase 6.5).
- [ ] **Game logic inside API routes:** `src/app/api/tournament/route.ts` (tournament resolution, CPU bids, seeded pool). Phase 5.
- [x] ~~Layer inversions~~: domain no longer imports data, hooks no longer render UI, components no longer import server types (Phase 4). ESLint now rejects new ones.
- [ ] **Circular import:** `draft → cpu → groupDraft → draft`. Phase 5.
- [x] ~~Module-level random state~~: `setSeed` is gone. The server seeds only inside synchronous `withSeed` blocks, which restore the previous seed and refuse async work; the browser uses `seedBrowserGame` (Phase 5.3). Franchise month-end no longer holds its seed across database writes.
- [ ] **The tournament route has its own hash and shuffle** (`weekPool`, `seededPool`). Moves to the shared `rng` with the rest of the tournament logic in Phase 5.6.

## Trust and data

- [ ] **CPU and mode game results come from the browser** (`gameRecords.ts`, `modeSave.ts` insert client-computed results). Coin caps limit the damage. Phase 5.1.
- [ ] **Cosmetic purchases** check price on the server but achievement eligibility only in the browser. Phase 5.1.
- [ ] Low-risk database items deferred from Phase 0: public read of profile coins and email setting; chat display names come from the client; `get_friends(for_user)` returns any player's list. See [db/DESIGN.md](../../db/DESIGN.md) §7.
- [ ] **`group_members` is readable by everyone** in production (names, seats, guest ids). Review with the group pages. Phase 5.
- [ ] **Tournament CPU winners can't be saved:** `daily_tournaments.winner_id` is a uuid but CPU ids look like `cpu-3`. Fix before tournaments ship.
- [ ] **One route builds its own admin client:** `src/app/api/tournament/route.ts` calls `createClient` instead of `getAdminClient()`. Phase 5.
- [ ] **Environment variables read outside a config module:** 20 files. Phase 5.
- [ ] **Queries that can exceed 1,000 rows without paging** (daily email, streak reminder). Phase 5.

## Code quality (coding)

- [ ] **Silent failures:** 39 `.catch(() => {})` / empty `catch {}`. Phase 5 (logger) and as files are touched.
- [ ] **Unstructured logging:** 35 `console.*` calls. Phase 5.
- [ ] **Very large files:** `src/domain/progression/achievements.ts` (3,810 lines), `src/server/matchServer.ts` (1,161), `src/app/group/[id]/page.tsx` (1,152), `src/app/match/[id]/page.tsx` (967), `src/components/play/AlternativeModes.tsx` (901), `src/server/groupOps.ts` (821), `src/domain/draft/draft.ts` (809), `src/domain/cpu/cpu.ts` (804), `src/domain/progression/missions.ts` (753), `src/app/playoff-run/page.tsx` (719), `src/app/play/cpu/page.tsx` (666), `src/domain/progression/poolUnlocks.ts` (659), `src/components/group/GroupGauntlet.tsx` (623). Phase 5.
- [x] ~~Confusing names~~: `weeklyChallenge.ts`, `lineupChallenges.ts`, `draft/DraftBudgetBar.tsx` (Phase 4).
- [ ] **Eastern-time math repeated:** 9 files compute the Eastern day themselves (`America/New_York`) instead of using `currentDay()`: `weeklyChallenge`, `dailyPoll`, `rewards`, `useStreak`, `funnelReport`, `franchise`, `homeLoaders`, `dailyThemes`, `src/app/api/tournament/route.ts`. Phase 5.
- [x] ~~Hardcoded rule text~~ in the UI: the tutorial, onboarding, home page and mode tagline read `STARTING_BUDGET`, `ROSTER_SIZE`, `SERIES_GAMES` (Phase 6.9). Still prose: the SEO and link-preview descriptions in `layout.tsx` / `opengraph-image.tsx` ("$25", "five legends").
- [x] ~~Pool id lists repeated~~: the fallback is `DEFAULT_POOL` (`domain/types.ts`); onboarding starts a `random` pool the player has. The remaining lists each have one purpose and a name (career opponents, CPU arena, pool groups); the tournament's weekly list moves with Phase 5.6.
- [x] ~~The browser checks are stale~~: `tests/e2e/smoke/drafts.mjs` (`npm run test:e2e`) plays a standard draft and a Blacktop game to their results and loads the main pages (about 45 s against a production build). Not in CI yet.
- [ ] **Untested domain code:** `cpu`, `chemistry`, `positionPenalty`, `coins`, `missions`, `draftRules`, `fullGm`, `blacktop`, `boxScore`, `tiers`, `stats`, `cpuBrain`, `cpuArena`, `dailyPoll` and others. (New tests exist for franchise, luck/rating, new modes and pool data.) Phase 7.

## Bugs found by the Phase 7 tests

The tests leave these out rather than lock in the wrong behavior. Each needs a decision before it's fixed.

- [x] ~~Mission draw is badly skewed~~: periods from `EVEN_DRAW_FROM` (day 2026-12-15, week 2026-W12-14, month 2027-01; moved from Dec 2 / Dec 7 so they're after the deploy) draw with the shared seeded `random`; earlier periods keep exactly their old missions (tested).
- [x] ~~Week and month starts an hour off across a clock change~~: `dayStartUtc`, `weekStartUtc`, `monthStartUtc` (one copy, in `missions.ts`) read the offset at that midnight and take `now`.
- [x] ~~Weekly "play on N days" missions count UTC days~~: they count Eastern days.
- [ ] **Clock reads inside domain code** ("No hidden time"): `currentDay`, `currentWeek`, `currentMonth` (`missions.ts`) and `dailyTheme`'s default argument still read the clock; the period starts now take `now`.
- [x] ~~GM title cut to one word~~: a long first line keeps everything before the comma, dash, colon or period; otherwise no title. Empty text gives `null`; wrapping quotes and periods are all removed.
- [ ] **Pool unlock details** (`poolUnlocks.ts`): the five starter pools say "Free to unlock" but cost 100 coins; "wings" uses the same check as "sf-only" (SF only); tier thresholds retype `POOL_COST` values.
- [ ] **Saved games lose two fields on rebuild** (`savedGame.ts`): Full GM money left (shown as $0, which would set the lowest facility tier if a screen read it) and each game's home court.
- [x] ~~International pool has no country chemistry~~: `Player` has an optional `country` and `poolEntryToPlayer` keeps it, so pool players carry their country to chemistry, the CPU's valuation, the roster slot and the achievement that counts international players (tested).
- [ ] **CPU levels in group drafts aren't in order** (`domain/cpu/cpu.ts` `getCpuBid`, used by `groupBrain`'s classic seats): Rookie, Pro, Starter and All-Star barely differ. Head to head on the two-seat group engine (reviewer, 2026-12-01): Pro over Rookie 52-54%, Starter over Pro 49-51%, All-Star over Starter 52-53%; All-NBA over All-Star 75%. (The earlier "Starter beats Pro only 39%" came from a different setup and wasn't reproduced.) All-NBA, Hall of Fame and Legend can also overspend because the per-player cap is applied before the level multipliers. One-on-one CPU games use `cpuBrain` and aren't affected.
- [ ] **CPU comment vs code** (`cpu.ts`): Rookie and Pro can pass on their last slot despite "never pass on the last slot"; `parseDifficulty` doesn't map old ids (`diff=hard`) while `cpuSeatTier` does.
- [ ] **Dead code:** `getCpuBidForEconomy` and `getBigRosterCpuBid` (`cpu.ts`) have no callers.
- [ ] **Small mode and helper issues:** `fullGm.ts`'s series loop hard-codes 4 and 7 (use `WINS_TO_TAKE_SERIES` / `SERIES_GAMES`); its header's bench weights disagree with `GM_SLOT_WEIGHTS`; `seriesTitle`'s doc names the wrong strings; `shortName` leaves odd characters in the last initial and returns `""` for a non-Latin name; `pickRandomPool` uses `Math.random()` (unseeded, against the domain rule); the Mystery CPU's "buy the exact rating" branch almost never fires; `withHints` doesn't check budget or duplicates (callers do).
- [x] ~~`admin/regen-titles` checks the API key before the caller~~: it checks the admin first. `tests/api/guards/` now checks every route refuses callers without credentials (reading the approved public list from architecture-standards).
- [x] ~~Route inputs not fully checked~~: group `customDeadlineHours` must be 1 hour to a week (400 otherwise, checked before any database read); `/api/notifications` `limit` must be a whole number from 1 (400 otherwise); bid amounts go through `bidAmountOf`, so only a real number is a bid (tested).
- [x] ~~Group cancel ignores its version check~~: a lost race is a 409 (tested).
- [ ] **The schema schedules a call to production** (`db/schema/09-site.sql`): building a database from `db/schema/` (a new dev project, a restore, the local test stack) adds a `pg_cron` job that calls `https://www.courtsidegm.com/api/bots/tick` every 10 minutes. The test setups switch it off (`supabase/local-only.sql`, `tests/helpers/db.ts`); the dev project would still call production. Fix: take the URL from a per-database setting, or move the job to a production-only script.
- [ ] **`GET /api/tournament` is public and writes** (seeds the week's tournament on first visit) but isn't on the approved public list. It's the one `KNOWN_GAPS` entry in `tests/helpers/guardsApi.ts` (checked by `tests/api/guards/knownGaps.test.ts`). Decide in Phase 5.6.

## Bugs found by the test-suite rewrite (2026-12-01)

Each has a correct test marked `todo` that passes once it's fixed. Verified by running unless noted.

- [ ] **Search for `**` lists every player** (`src/data/profiles.ts` `profileSearchFilter`): PostgREST reads `*` as a wildcard and it isn't escaped. On the local stack `**` matched 40 of 40 profiles. Test: `tests/db/profiles/searchProfiles.test.ts`.
- [ ] **Object built-in names pass as ids:** `isValidPoolId("constructor")` is true (`src/domain/players/poolData.ts` `hasPool` uses `in`), so creating a match or group with `category: "constructor"` passes the "Unknown pool" check and then crashes (500). Same for `isModeFilter("toString")` in `src/domain/site/activityFeed.ts` (admin activity filter). Use `Object.hasOwn`. Tests: `tests/unit/players/isValidPoolId`, `getPool`, `tests/unit/site/activityModeFilter`.
- [ ] **Head-to-head recaps mangle some opponent names** (`src/domain/pvp/pvp.ts` `personalizeRecap`): "CPU Slayer" becomes "CPU Slayer Slayer took Game 1"; `$$` in a name loses a character. The chained replaces re-run over the inserted name, and the name is used as a replacement pattern. Test: `tests/unit/recap/personalizeRecap`.
- [ ] **Bot schedule midnight an hour off on clock-change days** (`src/domain/pvp/botSchedule.ts` `easternClock`): on 2026-03-08 the day is taken to begin at 04:00Z instead of 05:00Z, so the bot tick counts an hour of games too many or too few. Reuse `dayStartUtc`. Test: `tests/unit/bots/easternClock`.
- [ ] **Funnel report skips a day after clocks spring forward** (`src/domain/site/funnelReport.ts`, steps back 24 h at a time): at 00:30 EDT on 2026-03-09 the daily rows go Mar 9, Mar 7, …, missing Mar 8. Reported by the test writer; test: `tests/unit/site/funnelReport`.
- [ ] **An empty or all-unknown roster unlocks "No Rings"** (`src/domain/progression/poolUnlocks.ts`): the check is "zero champions", so a roster with no real players qualifies. Test: `tests/unit/progression/rosterPoolUnlocks`.
- [ ] **Sealed lists accept `null` and text amounts** (`validateList` in `src/domain/pvp/pvpEngine.ts`, `validateGroupList`): `Number()` reads `null` as $0 and `"3"` as $3; live bids refuse both since Phase 7. Not yet a `todo` test.
- [ ] **`modeForSlot` with no other modes returns `undefined`** for non-Standard slots (`src/domain/pvp/botSchedule.ts`). No caller does this today. Test: `tests/unit/bots/slotMode`.
- [ ] **Close teams' series odds ignore the luck curve** (`src/domain/simulation/simulation.ts` `luckySeriesOdds`, ~147-163): the stretch search only covers factors 0-40, and at 0 the user still has home court in games 1, 2, 5, 7 (0.54). So for any rating gap from about -0.01 to +0.39 the odds come out near 0.54 instead of the curve's target: equal teams favor the user, and a user 0.001 weaker is still favored (0.536). Confirmed by the reviewer; a gap-0 fix makes the test pass. Tests: `tests/unit/simulation/luckySeriesOdds` (`todo`).
- [ ] **`dailyTheme` crashes on an invalid date** (`src/domain/progression/dailyThemes.ts`): an invalid `Date`, or any date before 1970-01-01 Eastern, throws "Cannot read properties of undefined (reading 'id')" because the day index goes NaN or negative, instead of a clear `RangeError` like `dayStartUtc`. No caller passes one today. Test: `tests/unit/progression/dailyTheme` (todo).
- [ ] **A match or group id that isn't a UUID is a 500 that shows the database's error** (`loadMatch` in `src/server/matchServer.ts`, `loadGroup` in `src/server/groupServer.ts`): both only refuse non-text ids and ids over 64 characters, so `{ op: "join", id: "abc" }` reaches Postgres and comes back as `500 {"error":"invalid input syntax for type uuid: \"abc\""}`. Should be 400 "Bad match id." with no database text: check the UUID shape before the lookup. Tests: `tests/api/match/join.test.ts`, `tests/api/group/start.test.ts` (todo).
- [ ] **`mark_read` ignores bad input and database errors** (`src/app/api/notifications/route.ts`): any truthy `all` (`"false"`, `1`) marks every notification read, and a non-UUID or non-text `id` answers `{ ok: true }` while the update's error is thrown away. Should be 400 for bad input and 500 when the write fails (no silent failures). Tests: `tests/api/notifications/mark_read.test.ts` (todo).
- [ ] **Profile name and username rules are only checked in the browser** (`src/hooks/AuthContext.tsx`: 2-24 characters, usernames lowercase a-z0-9; `db/schema/01-profiles.sql` has no checks): a player calling the data API directly can store a 5,000-character display name, or a username like "Big Fan X" that `/u/<username>` can never find (`get_profile_by_username` lowercases its input). Fix: check constraints matching the app's rules. Tests: `tests/db/profiles/profileWrites.test.ts` (todo).
- [ ] **`award_coins_server` takes a negative amount** (`db/schema/07-economy.sql`): `coins = coins + amount` with no check, and `profiles.coins` has no `>= 0` check, so a negative award (a server bug) silently takes coins and can leave a negative balance (200 - 500 = -300). Server-only, so low risk. Test: `tests/db/economy/awardCoinsServer.test.ts` (todo).
- [ ] **Players can preset a game's rating columns** (`db/schema/02-games.sql`): the browser's insert grant on `public.games` covers every column, so a player can save a game with `cpu_tier`, `cpu_rating`, `rating_change` and `rating_after` already set. The server then treats it as rated (`src/server/cpuRating.ts` `rateCpuGame`), shows the fake change on the results screen, profile and activity feed, and never moves the real rating. Fix: a column insert grant without those four columns. Test: `tests/db/games/gameWrites.test.ts` (todo). Phase 5.1.
- [ ] **Any signed-in player can post in any match or group chat** (`db/schema/06-social.sql`, policy "Users can send chat"): the insert check is only `auth.uid() = user_id`, not that the sender plays in the match or sits in the group. Reading is public by design; writing should be participants only. Test: `tests/db/social/chatMessages.test.ts` (todo).
- [ ] **A new challenge can name its own challenger** (`db/schema/06-social.sql`, policy "Signed-in users can create challenges"): the insert check is only `auth.uid() = creator_id`, so a player can create a challenge already "claimed" by another player with a made-up team rating and completion, showing that player as having lost. The check should also require `challenger_id is null` and `completed_at is null`. Test: `tests/db/social/challenges.test.ts` (todo).
- [ ] **Achievement replay can throw for one bad row** (`src/domain/progression/achievements.ts`): totals are updated outside the per-achievement try/catch, so a row whose `series_log` isn't a list stops the whole replay. Not yet a test.

## React

- [x] ~~No `error.tsx`, `not-found.tsx` or `global-error.tsx`~~: added at the app root (with crash reporting to `/api/client-error`).
- [x] ~~No `loading.tsx`, no route-level `error.tsx`~~: root and `(site)` `loading.tsx`; `error.tsx` for game, match and group (Phase 6.1).
- [x] ~~Client pages without titles~~: every page has a title and description. 28 of 39 pages are still client components (they hold game state); they get metadata from a `layout.tsx` beside them, which is the accepted pattern (decided 2026-11-29). `profile/[id]`, `play/friends` and `play/online` became server pages (Phase 6.5).
- [x] ~~Full-page navigation~~: `router.push` everywhere, with `<NewGamePerUrl>` for "Run it back" (Phase 6.7). Two commented exceptions remain: the results page's "Play again" (see react-standards §6) and account deletion.
- [x] ~~Header repeated by hand~~: the `app/(site)/` layout renders it (Phase 6.4). The match and group pages still render it in their `Shell`s, on purpose.
- [x] ~~Async effects without cancellation; search boxes without debounce~~: loads keyed by an id or player use `useAsync` (profile, game, challenge, ratings, email setting); the three player searches share `<PlayerSearch>` (Phase 6.2–6.3). Polling loops and once-per-game saves remain hand-written.
- [ ] **Duplicated UI pieces:** button class constants and local `Shell` wrappers in the group and match pages. (Copy-to-clipboard and player search are now shared.) Phase 6.
- [x] ~~Unlabeled inputs~~: every input has a label (Phase 6.6).
- [x] ~~Not real dialogs; `window.prompt`~~: both use `<Modal>`; copying uses `useCopyToClipboard` + `<CopyFallback>` (Phase 6.6).
- [x] ~~`eslint-disable` without a reason~~: 13 remain, each with its reason on the line above; a real gap in `SharePageClient` and two unneeded ones were fixed (Phase 6.10).

## Styling

- [x] ~~Arbitrary small font sizes~~: `text-2xs` / `3xs` / `4xs` (11 / 10 / 9 px) replace 258 of them (Phase 6.8). About 150 one-off display sizes (`text-[15px]`, `text-[28px]`…) remain; give a size a token when it's reused.
- [x] ~~Hardcoded colors~~: `background`, `surface`, `surface-sunken`, `brand` (amber, plus `brand-tint`, `brand-selected`) tokens; `amber-*` in the UI is now `brand-*` (Phase 6.8). Hex stays where Tailwind can't reach: emails, share cards, `global-error.tsx`, `icon.svg`. About 30 one-off tints (`bg-[#140f1f]`…) remain.
- [x] ~~Ad-hoc z-index values~~: a named scale, `z-sticky` to `z-toast` (Phase 6.8).
