# Test inventory

Every action a player or the server can take, read from the code, and the tests that cover it ([testing standards §7](../docs/standards/testing-standards.md#7-the-test-inventory)).

- **Generated and checked by `scripts/test/inventory.ts`.** `npm run test:inventory` fails when an action in the code has no row, a row's action is gone, the Tests column is out of date, or a path is `unreviewed`. `npm run test:inventory -- --write` adds and removes rows and refreshes the Tests column; it keeps Happy / Sad / Invalid.
- **Tests** (generated): the test files that import the rule, reach the route and name the op, visit the page, or name the database function or table. Guard tests (`api/guards/`) cover every route's refusal of callers without credentials.
- **Happy / Sad / Invalid** (written by people): `yes` when a test in the Tests column checks that path, `missing`, or `n/a: <reason>` when the path can't happen. **Notes** (written by people): anything a reader needs, e.g. “only reached through X”.

**549 actions: 423 have all three paths, 126 are missing at least one, 0 are unreviewed.**

## API /api/account/delete

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/account/delete` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: reads no body; the caller is the only input | sad = guards only; the bot-account refusal (400) is untested |

## API /api/admin/activity

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/admin/activity` | [api/guards/admin.test.ts](api/guards/admin.test.ts), [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | missing | sad from admin.test (403) and noCredentials; who/mode/before 400s untested |

## API /api/admin/analytics

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/admin/analytics` | [api/guards/admin.test.ts](api/guards/admin.test.ts), [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | missing | sad from admin.test (403); a day outside the range (400) is untested |

## API /api/admin/funnel

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/admin/funnel` | [api/guards/admin.test.ts](api/guards/admin.test.ts), [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: days is clamped to 1..90, nothing is refused |  |

## API /api/admin/regen-titles

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/admin/regen-titles` | [api/guards/admin.test.ts](api/guards/admin.test.ts), [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: onlyMissing that isn't true is read as false | happy needs the Anthropic fake |

## API /api/bots/tick

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/bots/tick` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | missing | n/a: the only input is the ?schedule=1 flag | public; the throttle skip is untested |
| `POST /api/bots/tick` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | n/a: public by decision (approved public list); it does its own bot work | n/a: takes no input | same handler as GET /api/bots/tick |

## API /api/client-error

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/client-error` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | n/a: public crash reports, any caller may send one | missing | 413 over 4000 chars and 400 non-JSON untested |

## API /api/cron/backfill

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/cron/backfill` | [api/guards/cron.test.ts](api/guards/cron.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: takes no input | cron.test's right-secret test only checks it isn't refused (database offline), no ending state |

## API /api/cron/daily-email

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/cron/daily-email` | [api/guards/cron.test.ts](api/guards/cron.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: takes no input | cron.test's right-secret test only checks it isn't refused (database offline), no ending state |

## API /api/cron/gm-titles

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/cron/gm-titles` | [api/guards/cron.test.ts](api/guards/cron.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: takes no input | cron.test's right-secret test only checks it isn't refused (database offline), no ending state |

## API /api/cron/streak-reminder

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/cron/streak-reminder` | [api/guards/cron.test.ts](api/guards/cron.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: takes no input | cron.test's right-secret test only checks it isn't refused (database offline), no ending state |

## API /api/franchise

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/franchise` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | n/a: public read-only board (approved public list) | n/a: no input; an unknown view falls back to the overview |  |
| `GET /api/franchise view=results` | none | missing | missing | missing | 404 for an unfinished month and 400 for a bad month untested |
| `GET /api/franchise view=table` | none | missing | n/a: public read-only power rankings | n/a: takes no input |  |
| `POST /api/franchise` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | n/a: the route's work is in its op rows | yes | yes |  |
| `POST /api/franchise action=claim` | [api/franchise/claim.test.ts](api/franchise/claim.test.ts) | yes | yes | yes |  |
| `POST /api/franchise action=view` | [api/franchise/view.test.ts](api/franchise/view.test.ts) | yes | yes | n/a: no input beyond the action | sad is the signed-out 401 |

## API /api/games/rewards

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/games/rewards` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | n/a: the route's work is in its op rows | yes | yes |  |
| `POST /api/games/rewards flow=cpu` | [api/rewards/cpu.test.ts](api/rewards/cpu.test.ts) | yes | yes | yes | run/difficulty (Playoff Run, rated CPU) paths and their ratings untested |
| `POST /api/games/rewards flow=mode` | [api/rewards/mode.test.ts](api/rewards/mode.test.ts) | yes | yes | yes | sad = signed-out 401 and the daily cap; someone else's game / too-old only tested for flow=cpu |

## API /api/group

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/group` | [api/group/request.test.ts](api/group/request.test.ts), [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | n/a: the route's work is in its op rows | yes | yes |  |
| `POST /api/group op=online_lobby` | none | missing | missing | missing |  |
| `POST /api/group op=create` | [api/group/create.test.ts](api/group/create.test.ts) | yes | yes | yes |  |
| `POST /api/group op=quick` | none | missing | missing | missing |  |
| `POST /api/group op=join` | none | missing | missing | missing |  |
| `POST /api/group op=leave` | none | missing | missing | missing | leaving itself is never tested |
| `POST /api/group op=kick` | none | missing | missing | missing |  |
| `POST /api/group op=start` | [api/group/start.test.ts](api/group/start.test.ts) | yes | yes | yes | a non-UUID group id (500 with the db error) is a todo test (known violation) |
| `POST /api/group op=cancel` | [api/group/cancel.test.ts](api/group/cancel.test.ts) | yes | yes | yes | covered by cancel.test.ts |
| `POST /api/group op=add_cpu` | none | missing | missing | missing |  |
| `POST /api/group op=set_cpu_difficulty` | none | missing | missing | missing |  |
| `POST /api/group op=list` | [api/group/list.test.ts](api/group/list.test.ts) | yes | yes | yes |  |
| `POST /api/group op=force` | none | missing | missing | missing |  |
| `POST /api/group op=bid` | [api/group/bid.test.ts](api/group/bid.test.ts) | yes | yes | yes |  |
| `POST /api/group op=place` | none | missing | missing | missing |  |
| `POST /api/group op=timeout` | none | missing | missing | missing |  |
| `POST /api/group op=gauntlet_play` | none | missing | missing | missing |  |
| `POST /api/group op=gauntlet_move` | none | missing | missing | missing |  |
| `POST /api/group op=gauntlet_close` | none | missing | missing | missing |  |
| `POST /api/group op=gauntlet_round` | none | missing | missing | missing |  |
| `POST /api/group op=cut_vs_cpus` | none | missing | missing | missing |  |

## API /api/group/guest

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/group/guest` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | missing | missing | public; wrong rejoin code 403, name taken 409, missing name/short name 400 all untested |

## API /api/group/host-view

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/group/host-view` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | missing | missing | credential guards pass; non-host 403 / host-still-playing 403 untested; missing matchId 400 untested |

## API /api/group/state

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/group/state` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | missing | missing | credential guards pass; non-member/non-host 403 untested; missing matchId 400 untested |

## API /api/leaderboard-alert

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/leaderboard-alert` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: reads no body | happy needs the email fake; email_sends once-a-day dedupe untested |

## API /api/match

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/match` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts), [api/match/unknownOp.test.ts](api/match/unknownOp.test.ts) | n/a: the route's work is in its op rows | yes | yes |  |
| `POST /api/match op=create` | [api/match/create.test.ts](api/match/create.test.ts) | yes | yes | yes |  |
| `POST /api/match op=quick` | none | missing | missing | missing |  |
| `POST /api/match op=hint` | none | missing | missing | missing |  |
| `POST /api/match op=decline` | [api/match/decline.test.ts](api/match/decline.test.ts) | yes | yes | yes |  |
| `POST /api/match op=timeout` | none | missing | missing | missing |  |
| `POST /api/match op=join` | [api/match/join.test.ts](api/match/join.test.ts) | yes | yes | yes | a non-UUID match id (500 leaking the db error) is a todo test (known violation) |
| `POST /api/match op=nominate` | none | missing | missing | missing |  |
| `POST /api/match op=bid` | [api/match/bid.test.ts](api/match/bid.test.ts) | yes | yes | yes |  |
| `POST /api/match op=list` | none | missing | missing | missing |  |
| `POST /api/match op=place` | none | missing | missing | missing |  |
| `POST /api/match op=forfeit` | none | missing | missing | missing |  |
| `POST /api/match op=calloff` | none | missing | missing | missing |  |
| `POST /api/match op=resign` | [api/match/resign.test.ts](api/match/resign.test.ts) | yes | yes | yes | covered by resign.test.ts |
| `POST /api/match op=recap` | none | missing | missing | missing |  |
| `POST /api/match op=ready` | none | missing | missing | missing |  |
| `POST /api/match op=bot_check` | none | missing | missing | missing |  |
| `POST /api/match op=cancel` | none | missing | missing | missing |  |
| `POST /api/match op=leave` | none | missing | missing | missing |  |

## API /api/notifications

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/notifications` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts), [api/notifications/unknownOp.test.ts](api/notifications/unknownOp.test.ts) | n/a: the route's work is in its op rows | yes | yes |  |
| `POST /api/notifications op=list` | [api/notifications/list.test.ts](api/notifications/list.test.ts) | yes | yes | yes |  |
| `POST /api/notifications op=mark_read` | [api/notifications/mark_read.test.ts](api/notifications/mark_read.test.ts) | yes | yes | yes | invalid: only 'neither id nor all changes nothing' passes; the 400 refusals for a bad id / non-true all are todo (known violation) |
| `POST /api/notifications op=invite` | [api/notifications/invite.test.ts](api/notifications/invite.test.ts) | yes | yes | yes |  |

## API /api/poll

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/poll` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | n/a: public read of today's poll | n/a: a malformed vid is ignored (no 'mine'), nothing is refused |  |
| `POST /api/poll` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | missing | missing | public; a second vote ignored, bot UA skipped, choice not 0/1 (400), no voter (400) all untested |

## API /api/pools/sync

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/pools/sync` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | yes | n/a: reads no body |  |

## API /api/purchase

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/purchase` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | n/a: the route's work is in its op rows | yes | yes |  |
| `POST /api/purchase kind=pool` | [api/purchase/buyPool.test.ts](api/purchase/buyPool.test.ts) | yes | yes | yes |  |
| `POST /api/purchase kind=cosmetic` | [api/purchase/buyCosmetic.test.ts](api/purchase/buyCosmetic.test.ts) | yes | yes | yes |  |

## API /api/recap

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/recap` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | missing | missing | public; per-caller rate limit and payload-shape 400 untested at the route |

## API /api/tournament

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/tournament` | [api/guards/knownGaps.test.ts](api/guards/knownGaps.test.ts) | missing | n/a: open to visitors by decision (KNOWN_GAPS, Phase 5.6) | n/a: takes no input |  |
| `POST /api/tournament` | [api/guards/badToken.test.ts](api/guards/badToken.test.ts), [api/guards/noCredentials.test.ts](api/guards/noCredentials.test.ts) | missing | missing | missing | credential guards pass; closed tournament 400 untested; bad body / no bids 400 untested |

## API /api/track

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `POST /api/track` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | missing | missing | public; bot UA dropped, bad vid/event 400, over 2000 chars 413 untested |

## API /api/unsubscribe

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `GET /api/unsubscribe` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | missing | missing | public; a wrong signature and missing uid/sig untested |
| `POST /api/unsubscribe` | [api/guards/publicList.test.ts](api/guards/publicList.test.ts) | missing | missing | missing | public; a wrong signature and missing uid/sig untested |

## Pages

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `page /` | [e2e/smoke/drafts.mjs](e2e/smoke/drafts.mjs) | yes | missing | missing | smoke: loads with an h1 only |
| `page /admin/activity` | none | missing | missing | missing | sad = a non-admin is refused |
| `page /admin/analytics` | none | missing | missing | missing | sad = a non-admin is refused |
| `page /admin/funnel` | none | missing | missing | missing | sad = a non-admin is refused |
| `page /blacktop` | [e2e/smoke/drafts.mjs](e2e/smoke/drafts.mjs) | yes | missing | missing | smoke: plays a full Blacktop game to the results |
| `page /career` | none | missing | missing | missing |  |
| `page /challenge/[id]` | none | missing | missing | missing |  |
| `page /deficit` | none | missing | missing | missing |  |
| `page /dev-notes` | none | missing | n/a: public page with nothing to refuse | n/a: takes no input |  |
| `page /downhill` | none | missing | missing | missing |  |
| `page /draft` | [e2e/smoke/drafts.mjs](e2e/smoke/drafts.mjs) | yes | missing | missing | smoke: plays a full Standard draft to the results |
| `page /falling-price` | none | missing | missing | missing |  |
| `page /franchise` | none | missing | missing | missing |  |
| `page /full-gm` | none | missing | missing | missing |  |
| `page /game/[id]` | none | missing | missing | missing |  |
| `page /gauntlet` | none | missing | missing | missing |  |
| `page /group/[id]` | none | missing | missing | missing |  |
| `page /how-to-play` | [e2e/smoke/drafts.mjs](e2e/smoke/drafts.mjs) | yes | n/a: public page with nothing to refuse | n/a: takes no input | smoke: loads with an h1 only |
| `page /match/[id]` | none | missing | missing | missing |  |
| `page /mystery` | none | missing | missing | missing |  |
| `page /nomination` | none | missing | missing | missing |  |
| `page /package-deal` | none | missing | missing | missing |  |
| `page /play/cpu` | [e2e/smoke/drafts.mjs](e2e/smoke/drafts.mjs) | yes | missing | missing | smoke: loads with an h1 only |
| `page /play/friends` | none | missing | missing | missing |  |
| `page /play/online` | none | missing | missing | missing |  |
| `page /playoff-run` | none | missing | missing | missing |  |
| `page /pools` | [e2e/smoke/drafts.mjs](e2e/smoke/drafts.mjs) | yes | missing | missing | smoke: loads with an h1 only |
| `page /pools/[id]` | none | missing | missing | missing |  |
| `page /privacy` | none | missing | n/a: public page with nothing to refuse | n/a: takes no input |  |
| `page /profile` | none | missing | missing | missing |  |
| `page /profile/[id]` | none | missing | missing | missing |  |
| `page /results` | none | missing | missing | missing |  |
| `page /sealed-list` | none | missing | missing | missing |  |
| `page /second-price` | none | missing | missing | missing |  |
| `page /share` | none | missing | missing | missing |  |
| `page /sunk-cost` | none | missing | missing | missing |  |
| `page /terms` | none | missing | n/a: public page with nothing to refuse | n/a: takes no input |  |
| `page /the-cut` | none | missing | missing | missing |  |
| `page /tournament` | none | missing | missing | missing |  |
| `page /u/[username]` | none | missing | missing | missing |  |
| `page /x-factor` | none | missing | missing | missing |  |

## Game rules: account

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `account/gmName.ts shortName` | [unit/account/shortName.test.ts](unit/account/shortName.test.ts) | yes | yes | yes | Two todo tests are known bugs (violations.md): a non-Latin name gives "", punctuation leaks into the last initial. |

## Game rules: cpu

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `cpu/cpu.ts cpuSeatTier` | [unit/cpu/cpuSeatTier.test.ts](unit/cpu/cpuSeatTier.test.ts) | yes | yes | yes |  |
| `cpu/cpu.ts generateCpuSealedList` | [unit/cpu/sealedList.test.ts](unit/cpu/sealedList.test.ts), [unit/group/cpuSeats.test.ts](unit/group/cpuSeats.test.ts) | yes | yes | yes | Invalid = old ids and no level given. An empty pool (avg NaN) is untested here; sealedListWith.test covers an empty pool giving []. |
| `cpu/cpu.ts getBigRosterCpuBid` | none | missing | missing | missing | No callers at all (dead code; Full GM's CPU is cpuBrain). |
| `cpu/cpu.ts getCpuBid` | [unit/cpu/standardBid.test.ts](unit/cpu/standardBid.test.ts), [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts) | yes | yes | yes | Only caller is groupBrain classicGroupBid (group drafts); 1v1 games bid with cpuBrain brainBid. |
| `cpu/cpu.ts getCpuBidForEconomy` | none | missing | missing | missing | No callers at all (dead code). |
| `cpu/cpu.ts normalizeDifficulty` | [unit/cpu/difficultyNormalize.test.ts](unit/cpu/difficultyNormalize.test.ts), [unit/cpu/difficultyParsing.test.ts](unit/cpu/difficultyParsing.test.ts), [unit/cpu/standardBid.test.ts](unit/cpu/standardBid.test.ts) | yes | yes | n/a: The argument is typed as a difficulty; values from outside go through parseDifficulty or cpuSeatTier first. |  |
| `cpu/cpu.ts parseDifficulty` | [unit/cpu/difficultyParsing.test.ts](unit/cpu/difficultyParsing.test.ts) | yes | yes | yes | todo test: old ids easy/medium/hard fall to the fallback (violations.md). |
| `cpu/cpu.ts sealedListWith` | [unit/cpu/sealedListWith.test.ts](unit/cpu/sealedListWith.test.ts) | yes | yes | yes | sealedListWith.test: a bigger star multiplier raises only above-average bids; scrubBid replaces passes; an empty pool gives []. Helper of generateCpuSealedList; could stop being exported. |
| `cpu/cpuArena.ts arena` | none | missing | n/a: tuning tool, nothing is refused | n/a: arguments come from scripts/cpu constants | Only used by scripts/cpu/cpu-elo.ts; not part of the game. Plays 21 matchups: too slow for a unit test. |
| `cpu/cpuArena.ts duel` | none | missing | n/a: tuning tool, nothing is refused | n/a: arguments come from matchup in the same file | One line over duelDraft (tested) and cpuWinChance (tested). Only caller is matchup in cpuArena.ts; could stop being exported. |
| `cpu/cpuArena.ts duelDraft` | [unit/cpu/arenaDuel.test.ts](unit/cpu/arenaDuel.test.ts) | yes | n/a: No sad or invalid path: the bot server passes a known mode, two real levels and its own seed; nothing here comes from a player. | n/a: No sad or invalid path: the bot server passes a known mode, two real levels and its own seed; nothing here comes from a player. |  |
| `cpu/cpuArena.ts expected` | [unit/cpu/arenaElo.test.ts](unit/cpu/arenaElo.test.ts) | yes | n/a: pure formula, nothing is refused | n/a: only fitElo calls it, with code constants | arenaElo.test: 0 edge 50%, 400 points = 10:1, symmetric. Only caller is fitElo; could stop being exported. |
| `cpu/cpuArena.ts fitElo` | [unit/cpu/arenaElo.test.ts](unit/cpu/arenaElo.test.ts) | yes | n/a: tuning tool, nothing is refused | n/a: input is arena's own win matrix | arenaElo.test recovers 7 tiers' ratings. todo test (violations.md): centres on 8400/n, not 1200, for a matrix that isn't 7 tiers (cpu-tune's 11-step grid; harmless there, it re-shifts). |
| `cpu/cpuArena.ts matchup` | none | missing | n/a: tuning tool, nothing is refused | n/a: arguments come from scripts/cpu constants | Only used by arena (same file) and scripts/cpu/cpu-tune.ts, cpu-probe.ts. Plays whole drafts: slow. |
| `cpu/cpuBrain.ts brainBid` | [unit/cpu/brainBid.test.ts](unit/cpu/brainBid.test.ts), [unit/cpu/setTestSkill.test.ts](unit/cpu/setTestSkill.test.ts), [unit/draft/cpuActionFor.test.ts](unit/draft/cpuActionFor.test.ts) | yes | yes | yes | brainBid.test: legal across modes and levels; Rookie front-loads vs Legend; deterministic and draws nothing from the game's streams; broke bids $0; nobody up passes; Rookie/Pro pass with no open slot; Legend never over user's money + $1; Downhill ceiling; invalid = no level -> Starter, old id -> mapped level. Look-ahead levels bid (up to $25) with no open slot, an unreachable state (not a todo). |
| `cpu/cpuBrain.ts brainHints` | [unit/cpu/mysteryHintChoice.test.ts](unit/cpu/mysteryHintChoice.test.ts) | yes | yes | n/a: The state comes from the draft engine and the sharpness from the level table (cpuBrain); neither is player input. | Sad = no player up / full roster buys nothing at Rookie and Legend (mysteryHintChoice.test). |
| `cpu/cpuBrain.ts brainNomination` | [unit/cpu/brainNomination.test.ts](unit/cpu/brainNomination.test.ts), [unit/draft/cpuNominationFor.test.ts](unit/draft/cpuNominationFor.test.ts) | yes | yes | yes | brainNomination.test: every level names a nominatable real player; held players skipped; nobody left -> null; no level -> Starter. |
| `cpu/cpuBrain.ts brainSealedList` | [unit/cpu/brainSealedList.test.ts](unit/cpu/brainSealedList.test.ts) | yes | yes | yes | brainSealedList.test: one legal line per player in order at every level (CPU with $6); Legend beats Rookie and beats its own quick list; deterministic, no outer draws; broke lists $0; no level -> Starter. |
| `cpu/cpuBrain.ts cpuModeOf` | [unit/cpu/cpuModeOf.test.ts](unit/cpu/cpuModeOf.test.ts) | yes | yes | yes | Flag precedence when several are set (e.g. allPay + secondPrice) is untested; no draft sets two. No callers outside cpuBrain.ts; could stop being exported. |
| `cpu/cpuBrain.ts cpuWinChance` | [unit/cpu/brainSealedList.test.ts](unit/cpu/brainSealedList.test.ts), [unit/cpu/cpuWinChance.test.ts](unit/cpu/cpuWinChance.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | cpuWinChance.test: stronger five favoured and symmetric, chemistry, Blacktop, Full GM facilities, Package Deal best five; identical rosters 0.5. Removing the Full GM branch makes the test hang (standard spread over 26 players), not fail fast. |
| `cpu/cpuBrain.ts gauss` | [unit/cpu/brainRandom.test.ts](unit/cpu/brainRandom.test.ts) | yes | n/a: pure math helper, nothing is refused | n/a: keys are built by the brain itself | brainRandom.test: fixed per key, mean ~0, sd ~1. Helper used by cpuBrain and groupBrain only. |
| `cpu/cpuBrain.ts hash` | [unit/cpu/brainRandom.test.ts](unit/cpu/brainRandom.test.ts) | yes | n/a: pure hash, nothing is refused | n/a: keys are built by the brain itself | brainRandom.test: FNV-1a known values. |
| `cpu/cpuBrain.ts normalQuantile` | [unit/cpu/normalQuantile.test.ts](unit/cpu/normalQuantile.test.ts) | yes | n/a: pure math helper, nothing is refused | n/a: every caller clamps p into (0, 1) | normalQuantile.test: middle values and symmetry. todo test (violations.md): the tails (p < 0.02425 or > 0.97575) have the wrong sign. |
| `cpu/cpuBrain.ts setTestSkill` | [unit/cpu/brainSealedList.test.ts](unit/cpu/brainSealedList.test.ts), [unit/cpu/setTestSkill.test.ts](unit/cpu/setTestSkill.test.ts) | yes | n/a: plain setter | n/a: only cpuArena calls it, with a Skill or null | setTestSkill.test: a set skill overrides every level; null restores them. Only caller is cpuArena (tuning). |
| `cpu/cpuBrain.ts sharpnessOf` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/cpu/sharpnessOf.test.ts](unit/cpu/sharpnessOf.test.ts) | yes | yes | n/a: mode and tier are typed unions from code | sharpnessOf.test: each mode's row; a mode with no row falls back to standard. Used by groupBrain and in-file. |
| `cpu/cpuBrain.ts skillAt` | [unit/cpu/setTestSkill.test.ts](unit/cpu/setTestSkill.test.ts), [unit/cpu/skillAt.test.ts](unit/cpu/skillAt.test.ts) | yes | yes | yes | skillAt.test: 1 = exact/16 samples; 0.35 boundary; below = no look-ahead + rush; outside 0-1 clamped. |
| `cpu/cpuBrain.ts stream` | [unit/cpu/brainRandom.test.ts](unit/cpu/brainRandom.test.ts) | yes | n/a: pure PRNG, nothing is refused | n/a: seeds are hashes the brain builds | brainRandom.test: same seed same sequence, in [0, 1). |
| `cpu/cpuBrain.ts uniform` | [unit/cpu/brainRandom.test.ts](unit/cpu/brainRandom.test.ts) | yes | n/a: pure math helper, nothing is refused | n/a: keys are built by the brain itself | brainRandom.test. The +0.5 that keeps it off exactly 0 isn't caught (needs a key hashing to 0). No callers outside cpuBrain.ts; could stop being exported. |
| `cpu/groupBrain.ts classicGroupBid` | [unit/cpu/classicGroupBid.test.ts](unit/cpu/classicGroupBid.test.ts) | yes | yes | n/a: The state and seat come from the group engine (groupBrainBid's file covers missing and old level ids). | No callers outside groupBrain.ts except tests (groupBrainBid calls it). |
| `cpu/groupBrain.ts groupBrainBid` | [unit/cpu/groupSeatBid.test.ts](unit/cpu/groupSeatBid.test.ts) | yes | yes | yes | todo test: group CPU levels aren't in order (Starter v Pro 48.8%), violations.md. |
| `cpu/groupBrain.ts groupSeatValue` | [unit/cpu/groupSeatBid.test.ts](unit/cpu/groupSeatBid.test.ts), [unit/cpu/groupSeatValue.test.ts](unit/cpu/groupSeatValue.test.ts) | yes | yes | n/a: The state comes from the group engine. | Sad = identical rosters score exactly 0.5; unplaced (pending) players count. No callers outside groupBrain.ts except tests. |
| `cpu/mysteryBrain.ts chooseHints` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/cpu/mysteryHintChoice.test.ts](unit/cpu/mysteryHintChoice.test.ts) | yes | yes | n/a: The state comes from the draft engine and the sharpness from the level table (cpuBrain); neither is player input. |  |
| `cpu/mysteryBrain.ts hintsHeld` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/cpu/mysteryHintPurchase.test.ts](unit/cpu/mysteryHintPurchase.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | No callers outside mysteryBrain.ts except tests; could stop being exported. |
| `cpu/mysteryBrain.ts hintSpend` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/cpu/mysteryHintPurchase.test.ts](unit/cpu/mysteryHintPurchase.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input |  |
| `cpu/mysteryBrain.ts isMysteryDraft` | [unit/cpu/mysteryHintPurchase.test.ts](unit/cpu/mysteryHintPurchase.test.ts) | yes | yes | n/a: reads one typed field of engine state | Sad = other modes and no mode are not Mystery (mysteryHintPurchase.test). |
| `cpu/mysteryBrain.ts matching` | [unit/cpu/mysteryCandidates.test.ts](unit/cpu/mysteryCandidates.test.ts) | yes | yes | n/a: candidates come from the pool and hints from the HintType union | No callers outside mysteryBrain.ts except tests; could stop being exported. |
| `cpu/mysteryBrain.ts mysteryView` | [unit/cpu/mysteryView.test.ts](unit/cpu/mysteryView.test.ts) | yes | yes | n/a: The view is built from the draft engine's own state. |  |
| `cpu/mysteryBrain.ts revealedIds` | [unit/cpu/mysteryView.test.ts](unit/cpu/mysteryView.test.ts) | yes | yes | n/a: The view is built from the draft engine's own state. | Only history entries are checked; rosters, pendingEntry and autoAward ids aren't. No callers outside mysteryBrain.ts except tests. |
| `cpu/mysteryBrain.ts withHints` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/cpu/mysteryHintChoice.test.ts](unit/cpu/mysteryHintChoice.test.ts), [unit/cpu/mysteryHintPurchase.test.ts](unit/cpu/mysteryHintPurchase.test.ts), [unit/cpu/mysteryView.test.ts](unit/cpu/mysteryView.test.ts), [unit/modes/mysteryBidAfterHints.test.ts](unit/modes/mysteryBidAfterHints.test.ts) | yes | yes | missing | Both invalid tests are todo (violations.md): it charges again for a hint already held and buys hints it can't afford. |

## Game rules: draft

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `draft/chemistry.ts chemistryBonuses` | [unit/draft/chemistryBonuses.test.ts](unit/draft/chemistryBonuses.test.ts) | yes | yes | yes |  |
| `draft/chemistry.ts chemistryBoost` | [unit/draft/chemistryBoost.test.ts](unit/draft/chemistryBoost.test.ts), [unit/group/cpuSeats.test.ts](unit/group/cpuSeats.test.ts), [unit/modes/gmTeamStrength.test.ts](unit/modes/gmTeamStrength.test.ts), [unit/modes/modeStrength.test.ts](unit/modes/modeStrength.test.ts) | yes | yes | yes | A zero-length roster ([]) gives NaN; untested. |
| `draft/chemistry.ts countryCode` | [unit/draft/countryCode.test.ts](unit/draft/countryCode.test.ts) | yes | yes | yes |  |
| `draft/chemistry.ts teamAbbrev` | [unit/draft/teamAbbrev.test.ts](unit/draft/teamAbbrev.test.ts) | yes | yes | yes |  |
| `draft/chemistry.ts teammatePairs` | [unit/draft/teammatePairs.test.ts](unit/draft/teammatePairs.test.ts) | yes | yes | yes |  |
| `draft/chemistry.ts wouldCreateChemistry` | [unit/draft/wouldCreateChemistry.test.ts](unit/draft/wouldCreateChemistry.test.ts) | yes | yes | yes |  |
| `draft/draft.ts advanceAfterReveal` | [unit/draft/advanceAfterReveal.test.ts](unit/draft/advanceAfterReveal.test.ts), [unit/draft/awardNextFreePlayer.test.ts](unit/draft/awardNextFreePlayer.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | advanceAfterReveal.test: next player up, tie to the back, coin-flip placement, free transfers start, draft ends re-seated, Nomination hold; sad = wrong phase unchanged. The legacy 'placing' branch (pendingEntry without a coin flip) is unreachable and untested. |
| `draft/draft.ts autoNomination` | [unit/draft/autoNomination.test.ts](unit/draft/autoNomination.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | autoNomination.test: best-rated; held skipped; nobody left / not Nomination -> null. |
| `draft/draft.ts awardNextFreePlayer` | [unit/draft/awardNextFreePlayer.test.ts](unit/draft/awardNextFreePlayer.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | awardNextFreePlayer.test: free, auto, logged; last one ends the draft; full receiving roster ends the draft; wrong phase / no award unchanged. |
| `draft/draft.ts bestSlotForPosition` | [unit/draft/bestSlotForPosition.test.ts](unit/draft/bestSlotForPosition.test.ts) | yes | yes | n/a: positions and roster come from player data and the engine | bestSlotForPosition.test: own slot, nearest, seeded tie, Full GM lowest; full roster -1. |
| `draft/draft.ts canUserBid` | [unit/draft/canUserBid.test.ts](unit/draft/canUserBid.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input |  |
| `draft/draft.ts cpuActionFor` | [unit/draft/cpuActionFor.test.ts](unit/draft/cpuActionFor.test.ts), [unit/draft/submitUserAction.test.ts](unit/draft/submitUserAction.test.ts) | yes | yes | yes | cpuActionFor.test: equals brainBid at the draft's level; X-Factor buff +20% / nerf -30% at 50%; capped at budget; pass stays pass; other player's trait ignored; nobody up passes; invalid = unknown trait id leaves the bid alone. |
| `draft/draft.ts cpuNominationFor` | [unit/draft/cpuNominationFor.test.ts](unit/draft/cpuNominationFor.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | cpuNominationFor.test: the brain's pick at the draft's level; nobody left -> null. |
| `draft/draft.ts createDraft` | [unit/draft/createDraft.test.ts](unit/draft/createDraft.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/savedGame/saveDraftHistory.test.ts](unit/savedGame/saveDraftHistory.test.ts) | yes | n/a: builds a draft from any player list, nothing is refused | yes | createDraft.test: 10 from the list, $25 a side, five open slots, seeded; invalid = a list of 3 and an empty list. |
| `draft/draft.ts createDraftFromPool` | [unit/draft/createDraftFromPool.test.ts](unit/draft/createDraftFromPool.test.ts) | yes | yes | yes | createDraftFromPool.test: seeded draw, preserveOrder keeps the first 10 as given, level and humans; sad = a short pool uses all of it; invalid = empty pool. |
| `draft/draft.ts createModeDraft` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/draft/createModeDraft.test.ts](unit/draft/createModeDraft.test.ts), [unit/modes/downhill.test.ts](unit/modes/downhill.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts), [unit/modes/secondPrice.test.ts](unit/modes/secondPrice.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts) | yes | n/a: builds a draft from options, nothing is refused | yes | createModeDraft.test: defaults, roster sizes per rules, Full GM budgets, economyBudget default and Deficit override; invalid = unknown rules id, empty pool. |
| `draft/draft.ts downhillCap` | [unit/modes/downhill.test.ts](unit/modes/downhill.test.ts) | yes | yes | yes | Header: "downhillCap itself only reads the state's own record, so its edge case is a cap of $0 (tested)." |
| `draft/draft.ts flipPerspective` | [unit/draft/flipPerspective.test.ts](unit/draft/flipPerspective.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts), [unit/pvp/cpuNomination.test.ts](unit/pvp/cpuNomination.test.ts) | yes | n/a: a pure view swap, nothing is refused | n/a: takes the draft engine's own state, never player input | Downhill, mysteryHints, nomination and sealed dropped-bid swaps are untested. |
| `draft/draft.ts isDraftComplete` | none | missing | missing | n/a: takes the draft engine's own state, never player input | No callers at all (dead code). |
| `draft/draft.ts nominatable` | [unit/cpu/brainNomination.test.ts](unit/cpu/brainNomination.test.ts), [unit/draft/cpuNominationFor.test.ts](unit/draft/cpuNominationFor.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | A non-Nomination draft returning [] is checked only through autoNomination.test. |
| `draft/draft.ts nominate` | [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts) | yes | yes | yes |  |
| `draft/draft.ts openSlotIndexes` | [unit/draft/openSlotIndexes.test.ts](unit/draft/openSlotIndexes.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input |  |
| `draft/draft.ts openSlots` | [unit/draft/openSlots.test.ts](unit/draft/openSlots.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input |  |
| `draft/draft.ts optimalOpenSlots` | [unit/draft/optimalOpenSlots.test.ts](unit/draft/optimalOpenSlots.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input |  |
| `draft/draft.ts pickSlotFromOptions` | [unit/draft/pickSlotFromOptions.test.ts](unit/draft/pickSlotFromOptions.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | Sad = a single bad option is still taken. |
| `draft/draft.ts placeUserPick` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts) | missing | missing | missing | The engine never sets placementOptions (every pick is auto-placed; pvp/roundBid.test: 'a match never stops for a slot choice'), so 'placing' is unreachable in new drafts. mysteryDraft.test calls it only in a branch that never runs. |
| `draft/draft.ts reoptimizeRoster` | [unit/draft/reoptimizeRoster.test.ts](unit/draft/reoptimizeRoster.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | reoptimizeRoster.test: greedy fix, prices kept, Blacktop; sad = already best, 0-1 players. todo test (violations.md): a partial roster is packed into the first slots (a center at C moves to SG). |
| `draft/draft.ts resolveRound` | [unit/cpu/mysteryHintChoice.test.ts](unit/cpu/mysteryHintChoice.test.ts), [unit/cpu/mysteryView.test.ts](unit/cpu/mysteryView.test.ts), [unit/draft/advanceAfterReveal.test.ts](unit/draft/advanceAfterReveal.test.ts), [unit/draft/awardNextFreePlayer.test.ts](unit/draft/awardNextFreePlayer.test.ts), [unit/draft/resolveRound.test.ts](unit/draft/resolveRound.test.ts), [unit/draft/settle.test.ts](unit/draft/settle.test.ts), [unit/draft/submitUserAction.test.ts](unit/draft/submitUserAction.test.ts), [unit/modes/downhill.test.ts](unit/modes/downhill.test.ts), [unit/modes/mysteryBidAfterHints.test.ts](unit/modes/mysteryBidAfterHints.test.ts), [unit/modes/mysteryRedact.test.ts](unit/modes/mysteryRedact.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts), [unit/modes/secondPrice.test.ts](unit/modes/secondPrice.test.ts) | yes | yes | yes | resolveRound.test: win/pay/place/log, Sunk Cost all-pay both ways (and pass/tie/coin-flip exceptions), second tie and second mutual pass coin flips (seeded, deferred placement), first tie, broke pass = $0, wrong phase; invalid = over budget, negative, fraction. |
| `draft/draft.ts rulesOf` | [unit/draft/rulesOf.test.ts](unit/draft/rulesOf.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts) | yes | yes | yes | One-line wrapper over getDraftRules. |
| `draft/draft.ts settle` | [unit/cpu/brainSealedList.test.ts](unit/cpu/brainSealedList.test.ts), [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/cpu/mysteryHintChoice.test.ts](unit/cpu/mysteryHintChoice.test.ts), [unit/cpu/mysteryView.test.ts](unit/cpu/mysteryView.test.ts), [unit/draft/settle.test.ts](unit/draft/settle.test.ts), [unit/modes/downhill.test.ts](unit/modes/downhill.test.ts), [unit/modes/expandPackageRoster.test.ts](unit/modes/expandPackageRoster.test.ts), [unit/modes/mysteryRedact.test.ts](unit/modes/mysteryRedact.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | settle.test: stops at the next bid, plays free transfers to the end, stops at a nomination; a bidding/done state comes back unchanged. |
| `draft/draft.ts startNomination` | [unit/cpu/brainNomination.test.ts](unit/cpu/brainNomination.test.ts), [unit/draft/advanceAfterReveal.test.ts](unit/draft/advanceAfterReveal.test.ts), [unit/draft/autoNomination.test.ts](unit/draft/autoNomination.test.ts), [unit/draft/cpuNominationFor.test.ts](unit/draft/cpuNominationFor.test.ts), [unit/draft/settle.test.ts](unit/draft/settle.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts) | yes | n/a: turns any fresh draft into Nomination, nothing is refused | n/a: called on drafts the engine just created | The 'first' argument is only weakly checked (play-out reads it back instead of asserting it). |
| `draft/draft.ts submitUserAction` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/draft/submitUserAction.test.ts](unit/draft/submitUserAction.test.ts), [unit/modes/expandPackageRoster.test.ts](unit/modes/expandPackageRoster.test.ts) | yes | yes | yes | submitUserAction.test: resolves against cpuActionFor; wrong phase / nobody up / Mystery in reveal unchanged; a bid over budget counts as the budget. |
| `draft/draftRules.ts getDraftRules` | [unit/draft/bestSlotForPosition.test.ts](unit/draft/bestSlotForPosition.test.ts), [unit/draft/getDraftRules.test.ts](unit/draft/getDraftRules.test.ts), [unit/draft/optimalOpenSlots.test.ts](unit/draft/optimalOpenSlots.test.ts), [unit/draft/pickSlotFromOptions.test.ts](unit/draft/pickSlotFromOptions.test.ts), [unit/draft/reoptimizeRoster.test.ts](unit/draft/reoptimizeRoster.test.ts), [unit/modes/createMatchDraft.test.ts](unit/modes/createMatchDraft.test.ts), [unit/recap/recapFormat.test.ts](unit/recap/recapFormat.test.ts), [unit/recap/recapPlayers.test.ts](unit/recap/recapPlayers.test.ts), [unit/simulation/draftBoxScores.test.ts](unit/simulation/draftBoxScores.test.ts) | yes | yes | yes | getDraftRules.test: each id's size, labels, penalty, tie-break; Package Deal keeps pairs in place; null/undefined/unknown/'' -> standard. |
| `draft/positionPenalty.ts effectiveRating` | [unit/draft/effectiveRating.test.ts](unit/draft/effectiveRating.test.ts) | yes | yes | yes | Sad = floor at 0; invalid = negative rating -> 0, out-of-range slot -> no penalty. |
| `draft/positionPenalty.ts optimalAssignment` | [unit/draft/optimalAssignment.test.ts](unit/draft/optimalAssignment.test.ts) | yes | yes | yes | The header says unknown positions are "covered below", but no test covers them. |
| `draft/positionPenalty.ts penaltyForSlot` | [unit/draft/optimalAssignment.test.ts](unit/draft/optimalAssignment.test.ts), [unit/draft/penaltyForSlot.test.ts](unit/draft/penaltyForSlot.test.ts), [unit/simulation/boxScore.test.ts](unit/simulation/boxScore.test.ts) | yes | yes | yes | penaltyForSlot.test: 0/2/5/8/12, nearest position, unknown beside known; invalid = slot 5 / -1, unknown or no positions -> 0. |
| `draft/positionPenalty.ts positionDistance` | [unit/draft/positionDistance.test.ts](unit/draft/positionDistance.test.ts) | yes | yes | yes | Helper of penaltyForSlot; could stop being exported. |
| `draft/positionPenalty.ts positionPenalty` | [unit/draft/positionPenalty.test.ts](unit/draft/positionPenalty.test.ts) | yes | yes | yes | Invalid = negative/fractional distance costs the maximum. Helper of penaltyForSlot; could stop being exported. |

## Game rules: modes

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `modes/blacktop.ts blacktopPenalty` | [unit/modes/blacktopPenalty.test.ts](unit/modes/blacktopPenalty.test.ts), [unit/modes/blacktopSeating.test.ts](unit/modes/blacktopSeating.test.ts) | yes | yes | yes | natural fit 0, one step 2, two steps 5; unknown position plays as Wing; slot 3 / -1 costs 0 |
| `modes/blacktop.ts blacktopSlotPosition` | none | missing | n/a: maps a slot index to a label; nothing is refused | missing | dead code: no callers at all (not even in its own file); not tested on purpose, could be deleted |
| `modes/blacktop.ts blacktopSpread` | [unit/modes/blacktopSeries.test.ts](unit/modes/blacktopSeries.test.ts), [unit/modes/blacktopSpread.test.ts](unit/modes/blacktopSpread.test.ts) | yes | yes | yes | blacktopSpread.test.ts: 90s v 70s = 20, best three picked across rosters, position penalties paid (three guards); sad: six equal players = 0 (the minimum spread is applied later, by luckWinProbability); invalid: empty rosters = LUCK.minSpread |
| `modes/blacktop.ts blacktopTeamStrength` | [unit/modes/blacktopSeries.test.ts](unit/modes/blacktopSeries.test.ts), [unit/modes/blacktopTeamStrength.test.ts](unit/modes/blacktopTeamStrength.test.ts), [unit/modes/modeStrength.test.ts](unit/modes/modeStrength.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts) | yes | yes | yes | average in natural slots, out-of-position penalty, chemistry; empty slots skipped; all-empty = 0 |
| `modes/blacktop.ts optimalBlacktopAssignment` | [unit/modes/blacktopSeating.test.ts](unit/modes/blacktopSeating.test.ts) | yes | yes | yes | sad: 1-2 players, more than three seats only the first three; invalid: empty list |
| `modes/blacktop.ts simulateBlacktopGame` | [unit/modes/blacktopGame.test.ts](unit/modes/blacktopGame.test.ts) | yes | n/a: a game sim refuses nothing; every pair of strengths plays to 21 | n/a: file header: "No invalid-input path: it takes two numbers and a game number from the series code; zero strength is the edge case tested." | tie-break and 200-possession cap are not checked |
| `modes/blacktop.ts simulateBlacktopSeries` | [unit/modes/blacktopSeries.test.ts](unit/modes/blacktopSeries.test.ts), [unit/recap/gameNarrative.test.ts](unit/recap/gameNarrative.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/simulation/xfactorSeries.test.ts](unit/simulation/xfactorSeries.test.ts) | yes | n/a: a series sim refuses nothing | yes | invalid: two empty rosters still play one game; the odds test compares against luckWinProbability(blacktopSpread), whose value is now checked directly in blacktopSpread.test.ts |
| `modes/franchise.ts dayOfMonth` | [unit/modes/franchiseDayOfMonth.test.ts](unit/modes/franchiseDayOfMonth.test.ts) | yes | yes | n/a: callers pass the server's clock (new Date()), never a player value; an Invalid Date gives NaN, not an error | franchiseDayOfMonth.test.ts: 0 on the 1st; sad: the Eastern midnight boundary in winter (05:00 UTC) and summer (04:00 UTC); passes under TZ=UTC, America/Los_Angeles, Asia/Kolkata |
| `modes/franchise.ts daysInMonth` | [api/franchise/view.test.ts](api/franchise/view.test.ts), [unit/modes/franchiseDaysInMonth.test.ts](unit/modes/franchiseDaysInMonth.test.ts) | yes | yes | yes | franchiseDaysInMonth.test.ts: 30/31; sad: February 28, leap 29, 2000 = 29, 2100 = 28; invalid: unpadded month |
| `modes/franchise.ts fairPrice` | [unit/modes/fairPrice.test.ts](unit/modes/fairPrice.test.ts) | yes | yes | yes | fairPrice.test.ts: $3 at 76, $42 at 95, doubling every ~5 points, monotonic; sad: $1 floor; invalid: rating 0 or negative = $1 |
| `modes/franchise.ts franchiseFacility` | [unit/modes/franchiseFacility.test.ts](unit/modes/franchiseFacility.test.ts) | yes | yes | n/a: money left can't go below $0 (franchiseServer refuses a claim that costs more than you have) | franchiseFacility.test.ts: tier and next tier, exactly at a tier's price; sad: under $5 (nothing, Practice Gym next), $40+ (Elite Campus, next null). Negative money would show next = 'No facilities' |
| `modes/franchise.ts franchiseMoney` | [unit/modes/franchiseMoney.test.ts](unit/modes/franchiseMoney.test.ts) | yes | yes | yes | sad: zero days shown clamps to $50; invalid: spending more than you had leaves negative money, not $0 (franchiseMoney.test.ts) |
| `modes/franchise.ts franchiseMonth` | [unit/modes/franchiseMonth.test.ts](unit/modes/franchiseMonth.test.ts) | yes | yes | n/a: callers pass the server's clock or a stored timestamp, never a player value | sad: Eastern vs UTC boundary. The old note was wrong: an Invalid Date doesn't throw, it returns "NaN-undefined" |
| `modes/franchise.ts franchisePlayer` | [unit/modes/franchisePlayer.test.ts](unit/modes/franchisePlayer.test.ts) | yes | yes | yes | franchisePlayer.test.ts: LeBron at his best rating across pools; sad: a movie character's id -> null; invalid: 0, -5, NaN -> null |
| `modes/franchise.ts franchisePlayers` | [api/franchise/claim.test.ts](api/franchise/claim.test.ts), [unit/modes/franchiseClaim.test.ts](unit/modes/franchiseClaim.test.ts), [unit/modes/franchisePlayers.test.ts](unit/modes/franchisePlayers.test.ts), [unit/modes/franchiseScore.test.ts](unit/modes/franchiseScore.test.ts), [unit/modes/pickLotPlayer.test.ts](unit/modes/pickLotPlayer.test.ts) | yes | yes | n/a: takes no input | franchisePlayers.test.ts: once each, every real pool player, each at his best rating; sad: fictional-legends and rappers (ids >= 90000) left out |
| `modes/franchise.ts franchisePrize` | [unit/modes/franchisePrize.test.ts](unit/modes/franchisePrize.test.ts) | yes | yes | yes | franchisePrize.test.ts: champion/finalist/semis/quarters in an 8-team bracket, a 4-team bracket counts back from the final; sad: missed playoffs = 0; invalid: empty bracket = 0 even for the named champion |
| `modes/franchise.ts franchiseScore` | [unit/modes/franchiseScore.test.ts](unit/modes/franchiseScore.test.ts) | yes | yes | yes | sad: $4 builds nothing, $500 caps at +5; invalid: negative money left builds no facilities (franchiseScore.test.ts) |
| `modes/franchise.ts isRealPlayer` | [unit/modes/isRealPlayer.test.ts](unit/modes/isRealPlayer.test.ts) | yes | yes | n/a: ids come from the content files or a lot row's integer player_id | isRealPlayer.test.ts: 89999 real, 90000 not; every fun-pool character is not real |
| `modes/franchise.ts lotExpired` | [unit/modes/franchiseLotPrice.test.ts](unit/modes/franchiseLotPrice.test.ts) | yes | yes | missing | boundary one ms before/at drop time tested; unparseable listedAt (NaN -> false, lot never dropped) untested |
| `modes/franchise.ts lotPrice` | [api/franchise/claim.test.ts](api/franchise/claim.test.ts), [unit/modes/franchiseLotPrice.test.ts](unit/modes/franchiseLotPrice.test.ts) | yes | yes | yes | sad: free at seven days; invalid: listing time in the future reads as just opened, ISO string accepted |
| `modes/franchise.ts monthEnd` | [unit/modes/franchiseMonth.test.ts](unit/modes/franchiseMonth.test.ts) | yes | yes | missing | sad: DST months and December rollover; invalid: malformed month string untested |
| `modes/franchise.ts monthLabel` | [unit/modes/franchiseMonthLabel.test.ts](unit/modes/franchiseMonthLabel.test.ts) | yes | n/a: pure formatter of a month id | yes | franchiseMonthLabel.test.ts: "November 2026"; invalid: unpadded month |
| `modes/franchise.ts monthName` | [unit/modes/franchiseMonthName.test.ts](unit/modes/franchiseMonthName.test.ts) | yes | n/a: pure formatter of a month id | yes | franchiseMonthName.test.ts: November/January/December; invalid: unpadded month; passes in three time zones |
| `modes/franchise.ts openingPrice` | [unit/modes/openingPrice.test.ts](unit/modes/openingPrice.test.ts) | yes | yes | yes | openingPrice.test.ts: 0.8x / 1.025x / just under 1.25x of fairPrice via injected rnd; sad: $1 floor; invalid: a draw outside 0-1 isn't clamped (1 -> 53, -10 -> $1 floor) |
| `modes/franchise.ts pickLotPlayer` | [unit/modes/pickLotPlayer.test.ts](unit/modes/pickLotPlayer.test.ts) | yes | yes | yes | pickLotPlayer.test.ts: draw picks first/last of the tier, every tier's pick is that tier; sad: on-board players skipped, never under 72, null when the tier is all on the board; invalid: unknown tier -> null |
| `modes/franchise.ts planClaim` | [unit/modes/franchiseClaim.test.ts](unit/modes/franchiseClaim.test.ts) | yes | yes | missing | sad: no-better claim refused, duplicate refused, filler-equal refused; invalid: a roster over 13 untested |
| `modes/franchise.ts playoffRoundName` | [unit/modes/playoffRoundName.test.ts](unit/modes/playoffRoundName.test.ts) | yes | yes | yes | playoffRoundName.test.ts: Quarterfinals/Semifinals/Final counted back; sad: earlier rounds numbered; invalid: a round past the final is 'Round N' |
| `modes/franchise.ts previousMonth` | [unit/modes/franchisePreviousMonth.test.ts](unit/modes/franchisePreviousMonth.test.ts) | yes | yes | yes | franchisePreviousMonth.test.ts: leading zero kept; sad: January -> previous December; invalid: unpadded month |
| `modes/franchise.ts rosterScore` | [unit/modes/franchiseClaim.test.ts](unit/modes/franchiseClaim.test.ts), [unit/modes/franchiseScore.test.ts](unit/modes/franchiseScore.test.ts) | yes | yes | missing | no direct test; covered through franchiseScore (filler beats nothing, rounded to a tenth) and planClaim (filler-equal player adds nothing); >13 players untested |
| `modes/franchise.ts tierOf` | [unit/modes/franchiseTierOf.test.ts](unit/modes/franchiseTierOf.test.ts), [unit/modes/pickLotPlayer.test.ts](unit/modes/pickLotPlayer.test.ts) | yes | n/a: every rating maps to a tier | yes | franchiseTierOf.test.ts: 91/86/80 cut-offs and one under each; invalid: 0 and negative = bench. Only caller outside tests is pickLotPlayer (same file) |
| `modes/fullGm.ts designateStars` | [unit/modes/fullGmSeries.test.ts](unit/modes/fullGmSeries.test.ts), [unit/modes/fullGmStars.test.ts](unit/modes/fullGmStars.test.ts), [unit/simulation/xfactorSeries.test.ts](unit/simulation/xfactorSeries.test.ts) | yes | yes | yes | header: "No invalid-input path beyond empty slots and an empty roster (tested)" |
| `modes/fullGm.ts facilityFor` | [unit/modes/fullGmFacilities.test.ts](unit/modes/fullGmFacilities.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts) | yes | yes | yes | fullGmFacilities.test.ts: tiers, $1 short of a tier, under $5, negative and NaN |
| `modes/fullGm.ts gmImpact` | [unit/modes/gmImpact.test.ts](unit/modes/gmImpact.test.ts) | yes | yes | yes | gmImpact.test.ts: Star x2, Co-Star x1.5 (starter 1.5, sixth man 1.2); sad: plain slot weights; invalid: slot past 13 = 0.1 |
| `modes/fullGm.ts gmPenalty` | [unit/modes/gmPenalty.test.ts](unit/modes/gmPenalty.test.ts), [unit/modes/seatGm.test.ts](unit/modes/seatGm.test.ts) | yes | yes | yes | starter penalties 2/5/8/12, bench 0, unknown or no position pays 12 |
| `modes/fullGm.ts gmSpread` | [unit/modes/fullGmSeries.test.ts](unit/modes/fullGmSeries.test.ts), [unit/modes/gmSpread.test.ts](unit/modes/gmSpread.test.ts) | yes | yes | yes | gmSpread.test.ts: 13 90s v 13 70s = 20, best 13 picked across rosters; sad: a few players split small; invalid: empty rosters = LUCK.minSpread |
| `modes/fullGm.ts gmTeamStrength` | [unit/modes/fullGmSeries.test.ts](unit/modes/fullGmSeries.test.ts), [unit/modes/gmTeamStrength.test.ts](unit/modes/gmTeamStrength.test.ts), [unit/modes/modeStrength.test.ts](unit/modes/modeStrength.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts) | yes | yes | yes | slot weights, Star x2, chemistry, out of position, all-empty = 0 |
| `modes/fullGm.ts optimalGmAssignment` | [unit/modes/optimalGmAssignment.test.ts](unit/modes/optimalGmAssignment.test.ts) | yes | yes | yes | optimalGmAssignment.test.ts: natural seating, five best start and bench by rating; sad: a better out-of-position player still starts, fewer than five seated near their positions; invalid: no players. Helper of seatGm, also used by draft/draftRules.ts |
| `modes/fullGm.ts seatGm` | [unit/modes/seatGm.test.ts](unit/modes/seatGm.test.ts), [unit/modes/simulateMatchSeries.test.ts](unit/modes/simulateMatchSeries.test.ts) | yes | yes | yes | sad: 14th player left off, five or fewer all start; invalid: no players |
| `modes/fullGm.ts simulateGmGame` | [unit/modes/simulateGmGame.test.ts](unit/modes/simulateGmGame.test.ts) | yes | yes | yes | simulateGmGame.test.ts: home games 1/2/5/7, scores within the noise cap of the projection, home court worth ~2 a game; sad: no ties; invalid: game outside 1-7 is a CPU home game |
| `modes/fullGm.ts simulateGmSeries` | [unit/modes/fullGmSeries.test.ts](unit/modes/fullGmSeries.test.ts), [unit/modes/simulateMatchSeries.test.ts](unit/modes/simulateMatchSeries.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/simulation/xfactorSeries.test.ts](unit/simulation/xfactorSeries.test.ts) | yes | n/a: a series sim refuses nothing | yes | header: "No invalid-input path beyond empty rosters (tested)"; odds test uses gmSpread itself as the expected spread |
| `modes/modeRecord.ts historyOf` | [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/savedGame/saveDraftHistory.test.ts](unit/savedGame/saveDraftHistory.test.ts) | yes | n/a: a serializer of engine history; nothing is refused | yes | invalid: empty history saves [] |
| `modes/modeRecord.ts serializeModeRoster` | [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/savedGame/saveModeRoster.test.ts](unit/savedGame/saveModeRoster.test.ts) | yes | yes | yes | sad: empty slots left out, missing label -> Slot N; invalid: no teams, empty roster |
| `modes/modeRecord.ts seriesLogOf` | [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/savedGame/saveSeriesLog.test.ts](unit/savedGame/saveSeriesLog.test.ts) | yes | yes | yes | sad: no home court known -> false; invalid: no games |
| `modes/modes.ts createMatchDraft` | [unit/modes/createMatchDraft.test.ts](unit/modes/createMatchDraft.test.ts), [unit/modes/createSoloModeDraft.test.ts](unit/modes/createSoloModeDraft.test.ts), [unit/modes/simulateMatchSeries.test.ts](unit/modes/simulateMatchSeries.test.ts), [unit/modes/startingBudgets.test.ts](unit/modes/startingBudgets.test.ts), [unit/modes/withXFactor.test.ts](unit/modes/withXFactor.test.ts) | yes | yes | yes | sad: Deficit shorts one side, mode twists; invalid: unknown pool id (unknown mode id untested) |
| `modes/modes.ts createSoloModeDraft` | [unit/modes/createSoloModeDraft.test.ts](unit/modes/createSoloModeDraft.test.ts) | yes | n/a: wraps createMatchDraft; no refusal of its own | yes | invalid: unknown pool id gives an empty pool |
| `modes/modes.ts deficitBudget` | [unit/modes/deficitBudget.test.ts](unit/modes/deficitBudget.test.ts) | yes | n/a: takes no input; draws $10-$20 from the seed | n/a: takes no input |  |
| `modes/modes.ts gameMode` | [api/match/create.test.ts](api/match/create.test.ts), [unit/modes/gameMode.test.ts](unit/modes/gameMode.test.ts) | yes | n/a: every valid id maps to its definition; the fallback is the invalid path | yes |  |
| `modes/modes.ts isGameMode` | [unit/modes/isGameMode.test.ts](unit/modes/isGameMode.test.ts) | yes | yes | yes | sad: group/CPU-only ids refused; invalid: wrong case, empty, non-strings |
| `modes/modes.ts modeStrength` | [unit/modes/fullGmFacilities.test.ts](unit/modes/fullGmFacilities.test.ts), [unit/modes/modeStrength.test.ts](unit/modes/modeStrength.test.ts) | yes | yes | yes | sad: facilities only in Full GM, out of position; invalid: empty rosters (unknown mode id untested) |
| `modes/modes.ts seriesTitle` | [unit/modes/seriesTitle.test.ts](unit/modes/seriesTitle.test.ts) | yes | n/a: pure label lookup | yes | seriesTitle.test.ts: Blacktop 'Game to 21', every other mode '7-Game Series'; invalid: unknown id. Its doc comment ('Game 3'/'The Game') doesn't match what it returns |
| `modes/modes.ts simulateMatchSeries` | [unit/modes/simulateMatchSeries.test.ts](unit/modes/simulateMatchSeries.test.ts) | yes | n/a: plays any finished draft; nothing is refused | yes | invalid: an unknown mode id is played as Standard (simulateMatchSeries.test.ts). An unfinished draft is untested |
| `modes/modes.ts startingBudgets` | [unit/modes/createMatchDraft.test.ts](unit/modes/createMatchDraft.test.ts), [unit/modes/startingBudgets.test.ts](unit/modes/startingBudgets.test.ts) | yes | yes | yes | happy: paid counted back, $0 adds nothing; sad: Deficit's short side reads back short before and after spending; invalid: empty slots and an entry saved without a price add nothing |
| `modes/mystery.ts hintsBought` | [unit/modes/mysteryHintReveal.test.ts](unit/modes/mysteryHintReveal.test.ts) | yes | yes | yes | sad: tier doesn't count as rating, nothing revealed; invalid: keys that aren't hints don't count as bought. (The match page defaults a missing revealed object to {}, so null never reaches it) |
| `modes/mystery.ts isHintType` | [unit/modes/mysteryHintReveal.test.ts](unit/modes/mysteryHintReveal.test.ts) | yes | n/a: a type guard; any non-hint value is the invalid path | yes |  |
| `modes/mystery.ts redactState` | [unit/modes/mysteryRedact.test.ts](unit/modes/mysteryRedact.test.ts) | yes | yes | n/a: file says "Invalid input: not applicable. The input is a DraftState the server built itself." |  |
| `modes/mystery.ts revealAll` | [unit/modes/mysteryHintReveal.test.ts](unit/modes/mysteryHintReveal.test.ts) | yes | yes | yes | sad: no hints / all false reveal nothing; invalid: keys that aren't hints reveal nothing |
| `modes/mystery.ts revealHint` | [unit/cpu/mysteryCandidates.test.ts](unit/cpu/mysteryCandidates.test.ts), [unit/modes/mysteryHintReveal.test.ts](unit/modes/mysteryHintReveal.test.ts) | yes | n/a: every hint type reveals its fact; nothing is refused | yes | invalid: a hint name that isn't a hint reveals nothing (returns undefined; callers guard with isHintType) |
| `modes/packageDeal.ts createPackageDraft` | [unit/modes/createPackageDraft.test.ts](unit/modes/createPackageDraft.test.ts), [unit/modes/expandPackageRoster.test.ts](unit/modes/expandPackageRoster.test.ts) | yes | yes | yes | sad: a six-player pool (blue-chips) deals three pairs; invalid: unknown pool id |
| `modes/packageDeal.ts drawPairs` | [unit/modes/drawPairs.test.ts](unit/modes/drawPairs.test.ts) | yes | yes | yes | drawPairs.test.ts: six pairs of 12 different pool players, seeded; sad: a six-player pool makes three pairs; invalid: unknown pool -> [] |
| `modes/packageDeal.ts expandPackageRoster` | [unit/modes/expandPackageRoster.test.ts](unit/modes/expandPackageRoster.test.ts) | yes | yes | yes | sad: five or fewer players, no cut; invalid: empty roster, non-pair entry |
| `modes/packageDeal.ts isPairId` | none | missing | missing | missing | dead code: no callers at all; not tested on purpose, could be deleted |
| `modes/packageDeal.ts pairOf` | [unit/modes/createPackageDraft.test.ts](unit/modes/createPackageDraft.test.ts) | yes | yes | yes | sad: a non-pair id -> null; invalid: a state with no packages -> null (createPackageDraft.test.ts) |
| `modes/savedGame.ts rebuildSavedGame` | [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts) | yes | yes | yes | two todo tests (Full GM money left, per-game home court) record known losses on rebuild |
| `modes/savedGame.ts rulesForMode` | [unit/savedGame/rulesForMode.test.ts](unit/savedGame/rulesForMode.test.ts) | yes | yes | yes | rulesForMode.test.ts: blacktop/full-gm own rules; sad: every other mode Standard; invalid: undefined, '' and wrong case -> Standard. Only caller is savedGame.ts |
| `modes/xfactor.ts adjustRoster` | [unit/modes/adjustRoster.test.ts](unit/modes/adjustRoster.test.ts) | yes | yes | yes | adjustRoster.test.ts: deltas added and rounded, input untouched; sad: floor at 30, a player who sat is a 60 (up or down); invalid: empty slots stay empty |
| `modes/xfactor.ts assignTraits` | [unit/modes/assignTraits.test.ts](unit/modes/assignTraits.test.ts) | yes | n/a: every player gets a trait; nothing is refused | yes | assignTraits.test.ts: real trait ids, chance 10-50 in steps of 5 (every step seen over 200 players), seeded; invalid: empty pool |
| `modes/xfactor.ts flipEvents` | none | missing | missing | missing | dead code: no callers at all; not tested on purpose (could be deleted, or head-to-head guests see X-Factor events from the wrong side) |
| `modes/xfactor.ts playXFactorSeries` | [unit/modes/playXFactorSeries.test.ts](unit/modes/playXFactorSeries.test.ts) | yes | n/a: a series sim refuses nothing | yes | playXFactorSeries.test.ts with a recording playGame: stops at toWin, goes 7, one game for toWin 1, adjusted strengths, history fed to traits (Chip on Shoulder); invalid: no traits = plain strengths, no events |
| `modes/xfactor.ts traitDef` | [unit/modes/traitDef.test.ts](unit/modes/traitDef.test.ts) | yes | n/a: a lookup; an unknown id is the invalid path | yes | traitDef.test.ts: card by id, every trait finds its own; invalid: unknown id, name instead of id, wrong case, whitespace -> undefined |
| `modes/xfactor.ts withXFactor` | [unit/modes/withXFactor.test.ts](unit/modes/withXFactor.test.ts) | yes | n/a: nothing is refused | yes | withXFactor.test.ts: current player, queue and pool get a trait and nobody else, rest of the draft unchanged, seeded; invalid: a player listed twice gets one trait, an empty draft gets none |
| `modes/xfactor.ts xfactorGame` | [unit/modes/xfactorGame.test.ts](unit/modes/xfactorGame.test.ts) | yes | yes | yes | xfactorGame.test.ts: all 40 traits' effects when they fire (plus Injury Prone sit, Cold Streak carry, Wild Card both ways, cancellation 'by'); sad: 22 conditions not met do nothing, 0% never fires, carried Cold Streak fires at 0% and doesn't carry again, roll rate ~chance; invalid: unknown trait id, empty slots skipped by team traits |
| `modes/xfactorSeries.ts xfactorSeries` | [unit/simulation/xfactorSeries.test.ts](unit/simulation/xfactorSeries.test.ts) | yes | yes | yes | sad: nerfs and Lockdown lose more; invalid/edge: no trait fires = plain series, unlisted players have no trait |

## Game rules: players

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `players/categories.ts asInPool` | [unit/players/asInPool.test.ts](unit/players/asInPool.test.ts) | yes | yes | yes | unit/players/asInPool.test.ts. todo test: pool ids that are Object built-in names (toString, constructor) give a jersey with an undefined team and number; the id comes from the public share link (violations.md: Object built-in names pass as ids). |
| `players/categories.ts drawDraftPool` | none | missing | missing | missing | No callers at all (dead code); not tested on purpose. |
| `players/categories.ts drawFromPool` | [unit/players/poolDraw.test.ts](unit/players/poolDraw.test.ts) | yes | yes | yes | Invalid (empty list -> []) is only reached through drawPool("no-such-pool") in the same file. |
| `players/categories.ts getCategoryPool` | none | missing | missing | missing | Only caller is drawDraftPool, which has no callers (dead); not tested on purpose. |
| `players/categories.ts shuffle` | [unit/players/shuffle.test.ts](unit/players/shuffle.test.ts) | yes | n/a: nothing is refused | n/a: lists come from code | unit/players/shuffle.test.ts: same items, seeded order, streams differ, input untouched, every item reaches every position over 300 seeds. |
| `players/jerseyAvatar.ts jerseyAvatarId` | none | missing | missing | missing | No callers at all (dead code); not tested on purpose. |
| `players/jerseyAvatar.ts jerseyAvatarPlayer` | [unit/players/jerseyAvatarPlayer.test.ts](unit/players/jerseyAvatarPlayer.test.ts), [unit/players/jerseyAvatarValue.test.ts](unit/players/jerseyAvatarValue.test.ts) | yes | yes | yes | unit/players/jerseyAvatarPlayer.test.ts: stored avatar text is untrusted; photo/none/null, unknown id, a team he never played for, empty/NaN ids and wrong-case prefix all checked. |
| `players/jerseyAvatar.ts jerseyAvatarValue` | [unit/players/jerseyAvatarValue.test.ts](unit/players/jerseyAvatarValue.test.ts) | yes | n/a: a formatter, nothing is refused | n/a: player comes from the avatar list | unit/players/jerseyAvatarValue.test.ts (with the round trip through jerseyAvatarPlayer). |
| `players/jerseyColors.ts jerseyColors` | [unit/players/jerseyColors.test.ts](unit/players/jerseyColors.test.ts) | yes | yes | yes | unit/players/jerseyColors.test.ts. The rule's near-black trim (#111111, for a light jersey) is untested: no untuned team in TEAM_COLORS has a light enough main color. |
| `players/poolCodec.ts decodeEntry` | [unit/players/decodeEntry.test.ts](unit/players/decodeEntry.test.ts), [unit/players/decodePool.test.ts](unit/players/decodePool.test.ts) | yes | yes | n/a: input is generated data | unit/players/decodeEntry.test.ts with hand-made compact data. Sad = a field the entry lacks stays absent. |
| `players/poolCodec.ts decodePool` | [unit/players/decodePool.test.ts](unit/players/decodePool.test.ts), [unit/players/encodePools.test.ts](unit/players/encodePools.test.ts) | yes | yes | n/a: input is generated data; poolData checks hasPool first | unit/players/decodePool.test.ts. Sad = a pool the data doesn't have is []. |
| `players/poolCodec.ts defaultEntryId` | [unit/players/defaultEntryId.test.ts](unit/players/defaultEntryId.test.ts) | yes | n/a: a formatter | n/a: names come from content files | unit/players/defaultEntryId.test.ts. No callers outside poolCodec.ts; could stop being exported. |
| `players/poolCodec.ts encodePools` | [unit/players/decodePool.test.ts](unit/players/decodePool.test.ts), [unit/players/encodePools.test.ts](unit/players/encodePools.test.ts) | yes | n/a: build-time encoder | n/a: input is the content files | unit/players/encodePools.test.ts with made-up entries (player stored once, diffs, absent fields, own entry ids, round trip). Only scripts/data/build-pool-data.ts calls it. |
| `players/poolData.ts bestEntries` | [unit/players/bestEntries.test.ts](unit/players/bestEntries.test.ts) | yes | yes | n/a: takes no input | unit/players/bestEntries.test.ts against an oracle built from poolIds/poolEntries. Sad = a lower-rated card in an earlier pool loses. Skipping the last pool is not caught (no player's best card is only there today). |
| `players/poolData.ts hasPool` | [unit/players/hasPool.test.ts](unit/players/hasPool.test.ts) | yes | yes | yes | unit/players/hasPool.test.ts. todo test: toString/constructor/__proto__ are accepted (violations.md: Object built-in names pass as ids). |
| `players/poolData.ts poolEntries` | [unit/players/bestEntries.test.ts](unit/players/bestEntries.test.ts), [unit/players/getPool.test.ts](unit/players/getPool.test.ts), [unit/players/poolEntries.test.ts](unit/players/poolEntries.test.ts), [unit/players/poolSize.test.ts](unit/players/poolSize.test.ts), [unit/progression/rosterPoolUnlocks.test.ts](unit/progression/rosterPoolUnlocks.test.ts) | yes | yes | yes | unit/players/poolEntries.test.ts (2020s-stars and clutch equal their files; unknown and legends []; empty/wrong case []). todo test: toString/constructor crash with a TypeError instead of [] (violations.md: Object built-in names pass as ids). getPool.test and rosterPoolUnlocks.test use it as an oracle. |
| `players/poolData.ts poolIds` | [unit/players/bestEntries.test.ts](unit/players/bestEntries.test.ts) | missing | n/a: takes no input | n/a: takes no input | Only config/poolData.test.ts checks it (configuration, not counted); a unit test would only repeat that check. bestEntries.test uses it to build its oracle. |
| `players/poolPages.ts poolPage` | [unit/players/poolPage.test.ts](unit/players/poolPage.test.ts) | yes | yes | yes |  |
| `players/poolPages.ts poolPages` | [unit/players/poolPages.test.ts](unit/players/poolPages.test.ts) | yes | yes | n/a: takes no input |  |
| `players/pools.ts allPoolIds` | [api/match/create.test.ts](api/match/create.test.ts), [unit/modes/franchisePlayer.test.ts](unit/modes/franchisePlayer.test.ts), [unit/modes/franchisePlayers.test.ts](unit/modes/franchisePlayers.test.ts), [unit/players/poolDraw.test.ts](unit/players/poolDraw.test.ts), [unit/players/viablePools.test.ts](unit/players/viablePools.test.ts) | missing | n/a: takes no input | n/a: takes no input | One-line wrapper over poolIds; every listed file uses it as setup. Not tested directly: it would only repeat config/poolData.test.ts. |
| `players/pools.ts drawPool` | [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/modes/downhill.test.ts](unit/modes/downhill.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts), [unit/modes/secondPrice.test.ts](unit/modes/secondPrice.test.ts), [unit/players/poolDraw.test.ts](unit/players/poolDraw.test.ts) | yes | yes | yes |  |
| `players/pools.ts getPool` | [api/match/create.test.ts](api/match/create.test.ts), [unit/cpu/mysteryHintChoice.test.ts](unit/cpu/mysteryHintChoice.test.ts), [unit/draft/chemistryBonuses.test.ts](unit/draft/chemistryBonuses.test.ts), [unit/draft/createDraft.test.ts](unit/draft/createDraft.test.ts), [unit/draft/createDraftFromPool.test.ts](unit/draft/createDraftFromPool.test.ts), [unit/draft/createModeDraft.test.ts](unit/draft/createModeDraft.test.ts), [unit/draft/wouldCreateChemistry.test.ts](unit/draft/wouldCreateChemistry.test.ts), [unit/group/drawGroupPool.test.ts](unit/group/drawGroupPool.test.ts), [unit/modes/createMatchDraft.test.ts](unit/modes/createMatchDraft.test.ts), [unit/modes/createPackageDraft.test.ts](unit/modes/createPackageDraft.test.ts), [unit/modes/drawPairs.test.ts](unit/modes/drawPairs.test.ts), [unit/modes/franchisePlayer.test.ts](unit/modes/franchisePlayer.test.ts), [unit/modes/franchisePlayers.test.ts](unit/modes/franchisePlayers.test.ts), [unit/modes/isRealPlayer.test.ts](unit/modes/isRealPlayer.test.ts), [unit/players/getPool.test.ts](unit/players/getPool.test.ts), [unit/players/pickRandomPool.test.ts](unit/players/pickRandomPool.test.ts), [unit/players/poolDraw.test.ts](unit/players/poolDraw.test.ts), [unit/players/poolPage.test.ts](unit/players/poolPage.test.ts), [unit/players/poolSize.test.ts](unit/players/poolSize.test.ts), [unit/players/viablePools.test.ts](unit/players/viablePools.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts) | yes | yes | yes | todo test: Object built-in names (toString, constructor) pass as ids (violations.md). |
| `players/pools.ts getPoolEntries` | [unit/players/getPoolEntries.test.ts](unit/players/getPoolEntries.test.ts) | yes | yes | n/a: unknown id is the sad path ([]) | unit/players/getPoolEntries.test.ts: both cards of a two-card player, equal to the content file; unknown and legends []. |
| `players/pools.ts isValidPoolId` | [api/match/create.test.ts](api/match/create.test.ts), [unit/players/isValidPoolId.test.ts](unit/players/isValidPoolId.test.ts) | yes | yes | yes | todo test: toString/constructor/__proto__ are accepted (violations.md). |
| `players/pools.ts poolName` | [unit/players/poolName.test.ts](unit/players/poolName.test.ts) | yes | yes | yes | Names looked up in CATEGORIES / THEMES / POOL_DISPLAY are never asserted (only Legends and the title-case fallback). |
| `players/pools.ts poolSize` | [unit/players/poolSize.test.ts](unit/players/poolSize.test.ts) | yes | yes | n/a: unknown id is the sad path (0) | unit/players/poolSize.test.ts: a two-card player counted once; Legends is its merged list; unknown/empty 0. |
| `players/randomPool.ts pickRandomPool` | [unit/players/pickRandomPool.test.ts](unit/players/pickRandomPool.test.ts) | yes | yes | n/a: minPlayers comes from code constants (10, 26) | todo test: unseeded Math.random (violations.md). |
| `players/randomPool.ts viablePools` | [api/match/create.test.ts](api/match/create.test.ts), [unit/players/pickRandomPool.test.ts](unit/players/pickRandomPool.test.ts), [unit/players/viablePools.test.ts](unit/players/viablePools.test.ts) | yes | yes | yes |  |
| `players/ratingTiers.ts ratingTier` | [unit/progression/ratingTier.test.ts](unit/progression/ratingTier.test.ts) | yes | yes | yes |  |
| `players/teamColors.ts colorsForPlayer` | [unit/players/colorsForPlayer.test.ts](unit/players/colorsForPlayer.test.ts) | yes | yes | yes | unit/players/colorsForPlayer.test.ts. |
| `players/teamColors.ts colorsForTeam` | [unit/players/colorsForTeam.test.ts](unit/players/colorsForTeam.test.ts) | yes | yes | yes | unit/players/colorsForTeam.test.ts. colorsForTeam("toString") returns Object.prototype.toString, but team names only come from content (jerseyAvatarPlayer only uses a stored team the player has), so not reachable. |
| `players/tiers.ts getTier` | [unit/cpu/mysteryHintChoice.test.ts](unit/cpu/mysteryHintChoice.test.ts), [unit/modes/mysteryHintReveal.test.ts](unit/modes/mysteryHintReveal.test.ts), [unit/progression/playerTier.test.ts](unit/progression/playerTier.test.ts) | yes | yes | yes | Two todo tests: a rating between tiers (87.5, 94.5, 77.5) and a rating above 99 return White (violations.md: getTier puts ratings between tiers in White). Latent: every content rating is a whole number 0-99 today. |

## Game rules: progression

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `progression/achievements.ts evaluateAchievements` | [unit/progression/achievementUnlocks.test.ts](unit/progression/achievementUnlocks.test.ts) | yes | yes | yes |  |
| `progression/achievements.ts unlockedJerseyTeams` | none | missing | missing | missing | No callers at all in src (could be deleted); not tested on purpose. |
| `progression/achievements.ts unlockedRewards` | [unit/progression/achievementRewards.test.ts](unit/progression/achievementRewards.test.ts) | yes | yes | yes |  |
| `progression/coins.ts gameCoins` | [unit/progression/gameCoins.test.ts](unit/progression/gameCoins.test.ts), [unit/progression/groupPlaceCoins.test.ts](unit/progression/groupPlaceCoins.test.ts) | yes | yes | yes |  |
| `progression/coins.ts groupPlaceCoins` | [unit/progression/groupPlaceCoins.test.ts](unit/progression/groupPlaceCoins.test.ts) | yes | yes | yes | unit/progression/groupPlaceCoins.test.ts: 1st = a non-Standard win's coins, 2nd-8th = a loss's, 0/negative/fractional/NaN never get the winner's coins. GROUP_PRIZES agreeing with it is a configuration check (not written). |
| `progression/cosmetics.ts buildStyle` | [unit/progression/profileStyle.test.ts](unit/progression/profileStyle.test.ts) | yes | yes | n/a: takes a ProfileStyle built by the avatar picker / bot wardrobe from known ids; parseStyle drops unknown values on read (tested) |  |
| `progression/cosmetics.ts franchiseOf` | [unit/progression/franchiseOf.test.ts](unit/progression/franchiseOf.test.ts) | yes | yes | yes | unit/progression/franchiseOf.test.ts: every current team, old names, 'A/B' names, defunct/movie teams null, null/empty/wrong case/Object built-ins null. |
| `progression/cosmetics.ts isJerseyAvatar` | none | missing | missing | missing | No callers at all in src (could be deleted); not tested on purpose. |
| `progression/cosmetics.ts nameStyle` | [unit/progression/nameStyle.test.ts](unit/progression/nameStyle.test.ts) | yes | yes | yes | unit/progression/nameStyle.test.ts. nameStyle("toString") gives { color: undefined } (renders as no style, harmless); parseStyle accepts c:"toString" for the same reason as the Object built-in names entry. |
| `progression/cosmetics.ts parseStyle` | [unit/progression/profileStyle.test.ts](unit/progression/profileStyle.test.ts) | yes | yes | yes |  |
| `progression/dailyPoll.ts botCounts` | [unit/progression/dailyPollBotVotes.test.ts](unit/progression/dailyPollBotVotes.test.ts), [unit/progression/dailyPollShownCounts.test.ts](unit/progression/dailyPollShownCounts.test.ts) | yes | yes | yes | No callers outside dailyPoll.ts (used by shownCounts); could stop being exported. |
| `progression/dailyPoll.ts botVotes` | [unit/progression/dailyPollBotVotes.test.ts](unit/progression/dailyPollBotVotes.test.ts), [unit/progression/dailyPollShownCounts.test.ts](unit/progression/dailyPollShownCounts.test.ts) | yes | n/a: takes no arguments | n/a: takes no arguments | dailyPollBotVotes.test.ts now pins it to the bot accounts: even, and more than BOT_IDS.length - 2 (8 instead of 10 fails). No callers outside dailyPoll.ts. |
| `progression/dailyPoll.ts dayFraction` | [unit/progression/dailyPollDayFraction.test.ts](unit/progression/dailyPollDayFraction.test.ts) | yes | n/a: every instant has a fraction of its Eastern day | n/a: called only with the clock (shownCounts' default); an invalid Date gives NaN, which botCounts treats as no bot votes | unit/progression/dailyPollDayFraction.test.ts (midnight 0, noon 0.5 in EST and EDT, seconds counted, clock default). The 0..1 clamp is unreachable for real dates. |
| `progression/dailyPoll.ts pollDay` | [unit/progression/dailyPollDay.test.ts](unit/progression/dailyPollDay.test.ts) | yes | n/a: every instant has an Eastern day | n/a: called only with the server/browser clock (no argument, or botTick's now) | unit/progression/dailyPollDay.test.ts: EST/EDT midnights, New Year, agrees with missions' currentDay on the frozen clock; passes under UTC, Los Angeles and Kolkata. |
| `progression/dailyPoll.ts pollFor` | [unit/progression/dailyPollPair.test.ts](unit/progression/dailyPollPair.test.ts) | yes | n/a: "every day has a poll, and the day key comes from pollDay() on the server, never from a request" (dailyPollPair.test.ts) | n/a: "the day key comes from pollDay() on the server, never from a request" (dailyPollPair.test.ts) |  |
| `progression/dailyPoll.ts shownCounts` | [unit/progression/dailyPollShownCounts.test.ts](unit/progression/dailyPollShownCounts.test.ts) | yes | yes | n/a: "people's counts are the server's own vote counts from the database, and the fraction comes from dayFraction(), clamped to 0..1" (dailyPollShownCounts.test.ts) |  |
| `progression/dailyThemes.ts dailyTheme` | [unit/progression/dailyTheme.test.ts](unit/progression/dailyTheme.test.ts), [unit/progression/missionChecks.test.ts](unit/progression/missionChecks.test.ts) | yes | n/a: "every instant has a Daily Draft" (dailyTheme.test.ts) | missing | Invalid path is only a todo test (violations.md: dailyTheme crashes on an invalid date). |
| `progression/dailyThemes.ts dailyThemeSeed` | none | missing | n/a: a string formatter with no refusal case | missing | No callers at all in src (could be deleted); not tested on purpose. |
| `progression/missions.ts checkMissions` | [unit/progression/missionChecks.test.ts](unit/progression/missionChecks.test.ts) | yes | yes | yes |  |
| `progression/missions.ts currentDay` | [api/rewards/cpu.test.ts](api/rewards/cpu.test.ts), [api/rewards/mode.test.ts](api/rewards/mode.test.ts), [unit/progression/dailyPollDay.test.ts](unit/progression/dailyPollDay.test.ts), [unit/progression/periodKeys.test.ts](unit/progression/periodKeys.test.ts) | yes | n/a: no refusal case; every instant has an Eastern day (day boundaries are covered) | n/a: "these take no arguments (they read the clock)" (periodKeys.test.ts) | api/rewards/*.test.ts only use it to compute expected values; dailyPollDay.test.ts uses it as an oracle. |
| `progression/missions.ts currentMonth` | [unit/progression/periodKeys.test.ts](unit/progression/periodKeys.test.ts) | yes | n/a: no refusal case; every instant has an Eastern month (boundaries covered) | n/a: "these take no arguments (they read the clock)" (periodKeys.test.ts) |  |
| `progression/missions.ts currentWeek` | [unit/progression/periodKeys.test.ts](unit/progression/periodKeys.test.ts) | yes | n/a: no refusal case; every instant has an Eastern week (boundaries covered) | n/a: "these take no arguments (they read the clock)" (periodKeys.test.ts) |  |
| `progression/missions.ts dayStartUtc` | [unit/progression/periodStarts.test.ts](unit/progression/periodStarts.test.ts) | yes | n/a: every instant has a day start (clock-change days covered) | yes |  |
| `progression/missions.ts getMissions` | [unit/progression/missionChecks.test.ts](unit/progression/missionChecks.test.ts), [unit/progression/missionDraw.test.ts](unit/progression/missionDraw.test.ts) | yes | yes | n/a: "period keys come only from currentDay/currentWeek/currentMonth on the server and in the missions panel, never from a request" (missionDraw.test.ts) |  |
| `progression/missions.ts getMonthlyMissions` | [unit/progression/missionChecks.test.ts](unit/progression/missionChecks.test.ts), [unit/progression/missionDraw.test.ts](unit/progression/missionDraw.test.ts) | yes | yes | n/a: "period keys come only from currentDay/currentWeek/currentMonth on the server and in the missions panel, never from a request" (missionDraw.test.ts) | Sad = legacy periods keep their recorded draw; the 'since' rule is skipped because "Monthly missions have no since yet". |
| `progression/missions.ts getWeeklyMissions` | [unit/progression/missionChecks.test.ts](unit/progression/missionChecks.test.ts), [unit/progression/missionDraw.test.ts](unit/progression/missionDraw.test.ts) | yes | yes | n/a: "period keys come only from currentDay/currentWeek/currentMonth on the server and in the missions panel, never from a request" (missionDraw.test.ts) |  |
| `progression/missions.ts monthStartUtc` | [unit/progression/periodStarts.test.ts](unit/progression/periodStarts.test.ts) | yes | n/a: every instant has a month start (clock-change months covered) | yes |  |
| `progression/missions.ts weekStartUtc` | [unit/progression/periodStarts.test.ts](unit/progression/periodStarts.test.ts) | yes | n/a: every instant has a week start (clock-change weeks covered) | yes |  |
| `progression/parseGmTitle.ts parseGmTitle` | [unit/progression/gmTitle.test.ts](unit/progression/gmTitle.test.ts) | yes | yes | yes |  |
| `progression/poolUnlocks.ts checkPoolUnlocks` | [unit/progression/rosterPoolUnlocks.test.ts](unit/progression/rosterPoolUnlocks.test.ts) | yes | yes | yes | Two todo tests: wings checks SF only; an empty/all-unknown roster unlocks No Rings. |
| `progression/poolUnlocks.ts getPoolCondition` | [unit/progression/poolCondition.test.ts](unit/progression/poolCondition.test.ts) | yes | n/a: a lookup with no refusal case; every pool in the game (Legends included) has a condition | yes | unit/progression/poolCondition.test.ts: every condition by id, the roty wins agree with isPoolTierUnlocked, the default pool is free; unknown/empty/wrong-case/Object built-in ids -> null (it uses a Map, so built-ins are safe). |
| `progression/poolUnlocks.ts getPoolCost` | [api/group/create.test.ts](api/group/create.test.ts), [api/purchase/buyPool.test.ts](api/purchase/buyPool.test.ts), [unit/progression/poolPrice.test.ts](unit/progression/poolPrice.test.ts) | yes | n/a: "every id gets a price (0 when not for sale); whether the player may buy it is isPoolTierUnlocked" (poolPrice.test.ts) | yes |  |
| `progression/poolUnlocks.ts getPoolTier` | [unit/progression/poolTier.test.ts](unit/progression/poolTier.test.ts) | yes | n/a: a lookup; every unlock pool has a tier | yes | No callers in src at all (only tests); could be deleted. |
| `progression/poolUnlocks.ts isPoolTierUnlocked` | [unit/progression/poolCondition.test.ts](unit/progression/poolCondition.test.ts), [unit/progression/poolTierUnlock.test.ts](unit/progression/poolTierUnlock.test.ts) | yes | yes | yes |  |
| `progression/poolUnlocks.ts isPoolUnlocked` | [api/match/create.test.ts](api/match/create.test.ts), [unit/progression/poolPlayable.test.ts](unit/progression/poolPlayable.test.ts) | yes | yes | yes |  |
| `progression/poolUnlocks.ts poolDisplayInfo` | [unit/progression/categoryName.test.ts](unit/progression/categoryName.test.ts), [unit/progression/poolDisplayName.test.ts](unit/progression/poolDisplayName.test.ts) | yes | n/a: every id gets a name (unknown ids are title-cased) | yes |  |
| `progression/ratingPay.ts activeSince` | [unit/progression/ratingActiveSince.test.ts](unit/progression/ratingActiveSince.test.ts) | yes | n/a: date arithmetic with no refusal case | n/a: now is always the server or browser clock | unit/progression/ratingActiveSince.test.ts: exactly 14 x 24 h to the ms (also across the November clock change), the edge game is on ratingBoard and 1 ms earlier is not, now untouched. |
| `progression/ratingPay.ts hourlyCoins` | [unit/progression/hourlyRatingCoins.test.ts](unit/progression/hourlyRatingCoins.test.ts), [unit/progression/ratingHourlyPrizes.test.ts](unit/progression/ratingHourlyPrizes.test.ts) | yes | yes | yes |  |
| `progression/ratingPay.ts hourlyPrizes` | [unit/progression/ratingHourlyPrizes.test.ts](unit/progression/ratingHourlyPrizes.test.ts) | yes | n/a: a lookup with no refusal case | yes | unit/progression/ratingHourlyPrizes.test.ts: 5 prizes biggest first, Standard bigger place for place, shown = paid (hourlyCoins); unknown/empty/wrong-case mode gets the smaller prizes. |
| `progression/ratingPay.ts payHour` | [unit/progression/ratingPayHour.test.ts](unit/progression/ratingPayHour.test.ts) | yes | n/a: date formatting with no refusal case | yes | unit/progression/ratingPayHour.test.ts: UTC hour, same hour for any instant in it, offset times, invalid -> RangeError. |
| `progression/ratingPay.ts ratingBoard` | [unit/progression/ratingActiveSince.test.ts](unit/progression/ratingActiveSince.test.ts), [unit/progression/ratingBoard.test.ts](unit/progression/ratingBoard.test.ts) | yes | yes | yes |  |
| `progression/ratingPay.ts ratingPayments` | [unit/progression/ratingPayments.test.ts](unit/progression/ratingPayments.test.ts) | yes | yes | yes |  |
| `progression/weeklyChallenge.ts challengeSeed` | [unit/progression/challengeSeries.test.ts](unit/progression/challengeSeries.test.ts) | yes | n/a: a seed formatter with no refusal case | n/a: "the week id comes from currentChallenge on the server, never a request" (challengeSeries.test.ts) |  |
| `progression/weeklyChallenge.ts currentChallenge` | [unit/progression/weeklyChallengeWeek.test.ts](unit/progression/weeklyChallengeWeek.test.ts) | yes | yes | yes |  |
| `progression/weeklyChallenge.ts previousChallenge` | [unit/progression/weeklyChallengeWeek.test.ts](unit/progression/weeklyChallengeWeek.test.ts) | yes | n/a: every instant has a previous week | yes | Invalid date -> RangeError added to weeklyChallengeWeek.test.ts. |
| `progression/weeklyChallenge.ts timeLeft` | [unit/progression/challengeTimeLeft.test.ts](unit/progression/challengeTimeLeft.test.ts) | yes | yes | n/a: endsAt is always currentChallenge's end and now the clock (an invalid Date would read 'NaNm left') | unit/progression/challengeTimeLeft.test.ts: days+hours, exactly a day, hours only, minutes only, clock default; sad = under a minute, the end and past the end read '0m left'. |

## Game rules: pvp

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `pvp/bots.ts botDue` | [unit/bots/botDue.test.ts](unit/bots/botDue.test.ts) | yes | yes | n/a: called only by server/botTick.ts with its own bots and clock | unit/bots/botDue.test.ts |
| `pvp/bots.ts botOf` | [unit/bots/botOf.test.ts](unit/bots/botOf.test.ts) | yes | n/a: a lookup with no refusal case | yes | unit/bots/botOf.test.ts: unknown id, bot name and empty id -> undefined |
| `pvp/bots.ts botPlan` | [unit/bots/botDue.test.ts](unit/bots/botDue.test.ts), [unit/bots/botPlan.test.ts](unit/bots/botPlan.test.ts) | yes | yes | n/a: called only by server/botTick.ts with its own bots and clock | unit/bots/botPlan.test.ts; sad = chance 0 / 0.6 sits windows out |
| `pvp/bots.ts botRoll` | [unit/bots/botRoll.test.ts](unit/bots/botRoll.test.ts) | yes | n/a: a hash with no refusal case | n/a: called only with the code's own keys | unit/bots/botRoll.test.ts: [0,1) range, even spread, neighbouring windows unrelated, key order matters |
| `pvp/bots.ts botWindow` | [unit/bots/botPlan.test.ts](unit/bots/botPlan.test.ts), [unit/bots/botWindow.test.ts](unit/bots/botWindow.test.ts) | yes | n/a: every instant is in a window | n/a: server/botTick.ts passes Date.now() | unit/bots/botWindow.test.ts; windows counted from the epoch, run under 3 TZs |
| `pvp/bots.ts isBot` | [unit/bots/isBot.test.ts](unit/bots/isBot.test.ts) | yes | yes | yes | unit/bots/isBot.test.ts: null/undefined/empty ids, a person's id, a bot's name |
| `pvp/bots.ts onlineBots` | [unit/bots/onlineBots.test.ts](unit/bots/onlineBots.test.ts) | yes | yes | n/a: server/botTick.ts passes Date.now() | unit/bots/onlineBots.test.ts. todo test: the same pair can be online two windows running after a bumped window (violations.md). |
| `pvp/botSchedule.ts botForSlot` | [unit/bots/slotBot.test.ts](unit/bots/slotBot.test.ts) | yes | yes | yes |  |
| `pvp/botSchedule.ts dayShareBy` | [unit/bots/dailySchedule.test.ts](unit/bots/dailySchedule.test.ts) | yes | yes | yes | No callers outside botSchedule.ts (used by soloDueBy/duelsDueBy); could stop being exported. |
| `pvp/botSchedule.ts duelsDueBy` | [unit/bots/dailySchedule.test.ts](unit/bots/dailySchedule.test.ts) | yes | yes | yes |  |
| `pvp/botSchedule.ts easternClock` | [unit/bots/easternClock.test.ts](unit/bots/easternClock.test.ts) | yes | yes | n/a: "The bot tick passes Date.now(), a number of milliseconds; there is no outside input." (easternClock.test.ts) | todo test: midnight is an hour off on clock-change days (violations.md). |
| `pvp/botSchedule.ts modeForSlot` | [unit/bots/slotMode.test.ts](unit/bots/slotMode.test.ts) | yes | yes | missing | Invalid path is only a todo test (violations.md: modeForSlot with no other modes returns undefined). |
| `pvp/botSchedule.ts soloDueBy` | [unit/bots/dailySchedule.test.ts](unit/bots/dailySchedule.test.ts) | yes | yes | yes |  |
| `pvp/botWardrobe.ts planBotErrand` | [unit/bots/botErrand.test.ts](unit/bots/botErrand.test.ts) | yes | yes | yes |  |
| `pvp/botWardrobe.ts tasteOf` | [unit/bots/botErrand.test.ts](unit/bots/botErrand.test.ts), [unit/bots/tasteOf.test.ts](unit/bots/tasteOf.test.ts) | yes | n/a: a lookup with no refusal case | yes | unit/bots/tasteOf.test.ts (listed bots, a drawn taste is stable); invalid in botErrand.test.ts. No callers outside botWardrobe.ts. |
| `pvp/fillers.ts cleanFillerName` | [unit/pvp/cleanFillerName.test.ts](unit/pvp/cleanFillerName.test.ts) | yes | yes | yes |  |
| `pvp/fillers.ts isFiller` | [unit/pvp/isFiller.test.ts](unit/pvp/isFiller.test.ts) | yes | yes | yes |  |
| `pvp/fillers.ts trimFillers` | [unit/pvp/trimFillers.test.ts](unit/pvp/trimFillers.test.ts) | yes | yes | yes |  |
| `pvp/groupDraft.ts allPassList` | [unit/group/groupList.test.ts](unit/group/groupList.test.ts), [unit/group/sealedDraft.test.ts](unit/group/sealedDraft.test.ts) | yes | n/a: builds a list from the server's own draft state; no refusal case | n/a: takes only the server's own GroupState |  |
| `pvp/groupDraft.ts bracketPlaces` | [unit/group/bracket.test.ts](unit/group/bracket.test.ts) | yes | yes | n/a: takes only playBracket's output |  |
| `pvp/groupDraft.ts createGroupDraft` | [unit/cpu/sealedList.test.ts](unit/cpu/sealedList.test.ts), [unit/cpu/sealedListWith.test.ts](unit/cpu/sealedListWith.test.ts), [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/createGroupDraft.test.ts](unit/group/createGroupDraft.test.ts) | yes | yes | yes | unit/group/createGroupDraft.test.ts: sad = game type too small (throws), invalid = unknown game type. |
| `pvp/groupDraft.ts drawGroupPool` | [unit/group/drawGroupPool.test.ts](unit/group/drawGroupPool.test.ts) | yes | yes | yes | unit/group/drawGroupPool.test.ts: even positions, game types that can't balance (Clutch, only PGs), too few players / unknown game type throw. Only caller is createGroupDraft; its '_players' argument is unused. |
| `pvp/groupDraft.ts groupBidders` | [unit/cpu/groupSeatBid.test.ts](unit/cpu/groupSeatBid.test.ts), [unit/group/groupBidders.test.ts](unit/group/groupBidders.test.ts) | yes | yes | n/a: takes only the server's own GroupState | unit/group/groupBidders.test.ts: broke GMs stay in, full rosters / all-pending / done are out. |
| `pvp/groupDraft.ts groupCurrentPlayer` | [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/roundBids.test.ts](unit/group/roundBids.test.ts) | yes | yes | n/a: takes only the server's own GroupState |  |
| `pvp/groupDraft.ts groupOpenSlots` | [unit/cpu/classicGroupBid.test.ts](unit/cpu/classicGroupBid.test.ts), [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/groupOpenSlots.test.ts](unit/group/groupOpenSlots.test.ts) | yes | yes | n/a: takes only the server's own GroupState and a seat the server picked | unit/group/groupOpenSlots.test.ts: pending players subtract from open slots. |
| `pvp/groupDraft.ts groupOwing` | [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/groupBidders.test.ts](unit/group/groupBidders.test.ts), [unit/group/roundBids.test.ts](unit/group/roundBids.test.ts) | yes | yes | n/a: takes only the server's own GroupState |  |
| `pvp/groupDraft.ts groupPlacementOptions` | [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/groupPlacement.test.ts](unit/group/groupPlacement.test.ts) | yes | yes | yes | Invalid: a seat that doesn't exist (groupPlacement.test.ts). |
| `pvp/groupDraft.ts groupRatingChanges` | [unit/group/legacyGroupRating.test.ts](unit/group/legacyGroupRating.test.ts) | yes | yes | n/a: takes only playBracket's output (old groups) |  |
| `pvp/groupDraft.ts groupToPlace` | [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/groupPlacement.test.ts](unit/group/groupPlacement.test.ts) | yes | yes | yes | Invalid: a seat that doesn't exist (groupPlacement.test.ts). |
| `pvp/groupDraft.ts maxGroupSize` | none | missing | missing | missing | Not tested on purpose: no callers in src at all (could be deleted). Only reached by tests/config/groupSize.test.ts. |
| `pvp/groupDraft.ts placeGroupPick` | [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/groupPlacement.test.ts](unit/group/groupPlacement.test.ts) | yes | yes | yes |  |
| `pvp/groupDraft.ts playBracket` | [api/group/list.test.ts](api/group/list.test.ts), [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/bracket.test.ts](unit/group/bracket.test.ts), [unit/group/legacyGroupRating.test.ts](unit/group/legacyGroupRating.test.ts) | yes | yes | n/a: takes only the finished GroupState resolveGroupDraft built | Sad = byes for seeds without an opponent. api/group/list.test.ts and legacyGroupRating.test.ts only use it to build fixtures. |
| `pvp/groupDraft.ts resolveGroupDraft` | [api/group/list.test.ts](api/group/list.test.ts), [unit/group/bracket.test.ts](unit/group/bracket.test.ts), [unit/group/cpuSeats.test.ts](unit/group/cpuSeats.test.ts), [unit/group/legacyGroupRating.test.ts](unit/group/legacyGroupRating.test.ts), [unit/group/roundBids.test.ts](unit/group/roundBids.test.ts), [unit/group/sealedDraft.test.ts](unit/group/sealedDraft.test.ts) | yes | yes | yes |  |
| `pvp/groupDraft.ts resolveGroupRound` | [api/group/bid.test.ts](api/group/bid.test.ts), [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/groupPlacement.test.ts](unit/group/groupPlacement.test.ts), [unit/group/roundBids.test.ts](unit/group/roundBids.test.ts) | yes | yes | yes |  |
| `pvp/groupDraft.ts startGroupRounds` | [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/group/groupBidders.test.ts](unit/group/groupBidders.test.ts), [unit/group/groupOpenSlots.test.ts](unit/group/groupOpenSlots.test.ts), [unit/group/groupPlacement.test.ts](unit/group/groupPlacement.test.ts), [unit/group/roundBids.test.ts](unit/group/roundBids.test.ts) | yes | n/a: sets up a fresh server-built draft; no refusal case | n/a: takes only the GroupState createGroupDraft built |  |
| `pvp/groupDraft.ts validateGroupList` | [unit/group/groupList.test.ts](unit/group/groupList.test.ts) | yes | yes | yes | todo test: null and "3" amounts are accepted (violations.md). |
| `pvp/groupGauntlet.ts aliveEntries` | [unit/group/aliveEntries.test.ts](unit/group/aliveEntries.test.ts) | yes | yes | n/a: takes only the server's stored GauntletState | unit/group/aliveEntries.test.ts |
| `pvp/groupGauntlet.ts applyGauntletMove` | [unit/modes/gauntletRound.test.ts](unit/modes/gauntletRound.test.ts) | yes | yes | yes |  |
| `pvp/groupGauntlet.ts closeEntry` | [unit/group/gauntletDone.test.ts](unit/group/gauntletDone.test.ts), [unit/modes/gauntletStandings.test.ts](unit/modes/gauntletStandings.test.ts) | yes | yes | n/a: takes only the server's stored entries |  |
| `pvp/groupGauntlet.ts eliminationRoundTier` | [unit/group/eliminationRoundTier.test.ts](unit/group/eliminationRoundTier.test.ts) | yes | yes | yes | unit/group/eliminationRoundTier.test.ts: sad = no stored spec falls back to tierOf; invalid = round 0 / 12. UI only (GroupGauntlet.tsx). |
| `pvp/groupGauntlet.ts eliminationStandings` | [unit/modes/eliminationRound.test.ts](unit/modes/eliminationRound.test.ts) | yes | yes | n/a: takes only the server's stored entries | The closedRounds argument is checked through standingsOf (unit/group/standingsOf.test.ts). |
| `pvp/groupGauntlet.ts eliminationTier` | [unit/modes/eliminationRound.test.ts](unit/modes/eliminationRound.test.ts) | yes | yes | yes | Invalid: more alive than the field, a field of 1, nobody alive (eliminationRound.test.ts). |
| `pvp/groupGauntlet.ts gauntletDone` | [unit/group/gauntletDone.test.ts](unit/group/gauntletDone.test.ts) | yes | yes | n/a: takes only the server's stored GauntletState | unit/group/gauntletDone.test.ts |
| `pvp/groupGauntlet.ts gauntletRoundDraft` | [unit/modes/gauntletRound.test.ts](unit/modes/gauntletRound.test.ts) | yes | n/a: every round opens a draft | n/a: the round spec is built by the server when the group is created |  |
| `pvp/groupGauntlet.ts gauntletStandings` | [unit/modes/gauntletStandings.test.ts](unit/modes/gauntletStandings.test.ts) | yes | yes | n/a: takes only the server's stored entries |  |
| `pvp/groupGauntlet.ts gauntletStrength` | [unit/group/gauntletStrength.test.ts](unit/group/gauntletStrength.test.ts), [unit/group/scoreEliminationRound.test.ts](unit/group/scoreEliminationRound.test.ts), [unit/modes/gauntletRound.test.ts](unit/modes/gauntletRound.test.ts) | yes | n/a: arithmetic with no refusal case | n/a: rosters come from the draft engine | unit/group/gauntletStrength.test.ts: chemistry counts; no chemistry = lineup strength. |
| `pvp/groupGauntlet.ts hoursLabel` | [unit/group/hoursLabel.test.ts](unit/group/hoursLabel.test.ts) | yes | n/a: a label formatter with no refusal case | n/a: called with GAUNTLET_HOURS_OPTIONS or stored hours | unit/group/hoursLabel.test.ts. UI only. |
| `pvp/groupGauntlet.ts isElimination` | [unit/group/isElimination.test.ts](unit/group/isElimination.test.ts) | yes | yes | yes | unit/group/isElimination.test.ts: sad = legacy group, invalid = null/undefined. |
| `pvp/groupGauntlet.ts isGauntletHours` | none | missing | missing | missing | Not tested on purpose: no callers at all in src (could be deleted). |
| `pvp/groupGauntlet.ts isGauntletMove` | [unit/modes/gauntletRound.test.ts](unit/modes/gauntletRound.test.ts) | yes | n/a: a type guard; every refusal is malformed input | yes |  |
| `pvp/groupGauntlet.ts isGauntletRoundHours` | [unit/group/isGauntletRoundHours.test.ts](unit/group/isGauntletRoundHours.test.ts) | yes | n/a: a type guard; every refusal is malformed input | yes | unit/group/isGauntletRoundHours.test.ts (server/groupOps.ts validates the body's round hours with it). |
| `pvp/groupGauntlet.ts nextRound` | [unit/group/nextRound.test.ts](unit/group/nextRound.test.ts) | yes | yes | n/a: takes only the server's stored entries | unit/group/nextRound.test.ts |
| `pvp/groupGauntlet.ts resolveEliminationRound` | [unit/modes/eliminationRound.test.ts](unit/modes/eliminationRound.test.ts) | yes | yes | yes |  |
| `pvp/groupGauntlet.ts roundHoursLabel` | [unit/group/roundHoursLabel.test.ts](unit/group/roundHoursLabel.test.ts) | yes | n/a: a label formatter with no refusal case | n/a: called with GAUNTLET_ROUND_HOURS_OPTIONS or stored hours | unit/group/roundHoursLabel.test.ts. UI only. |
| `pvp/groupGauntlet.ts roundsCleared` | [unit/group/roundsCleared.test.ts](unit/group/roundsCleared.test.ts) | yes | n/a: a count with no refusal case | n/a: takes only the server's stored entries | unit/group/roundsCleared.test.ts |
| `pvp/groupGauntlet.ts roundToPlay` | [unit/group/roundToPlay.test.ts](unit/group/roundToPlay.test.ts) | yes | yes | n/a: takes only the server's stored GauntletState | unit/group/roundToPlay.test.ts: both formats; already played / out / cleared -> null. |
| `pvp/groupGauntlet.ts scoreEliminationRound` | [unit/group/scoreEliminationRound.test.ts](unit/group/scoreEliminationRound.test.ts) | yes | n/a: every finished draft gets a log line | n/a: takes only the server's finished draft | unit/group/scoreEliminationRound.test.ts: score with chemistry, rounded, money left, a weaker team still 'played'. |
| `pvp/groupGauntlet.ts scoreGauntletRound` | [unit/modes/gauntletRound.test.ts](unit/modes/gauntletRound.test.ts) | yes | yes | n/a: takes only the server's finished draft |  |
| `pvp/groupGauntlet.ts standingsOf` | [unit/group/standingsOf.test.ts](unit/group/standingsOf.test.ts) | yes | n/a: chooses a format; no refusal case | n/a: takes only stored GauntletState | unit/group/standingsOf.test.ts: the open round's scores don't leak. YourGames only. |
| `pvp/groupGauntlet.ts tierOf` | [unit/group/tierOf.test.ts](unit/group/tierOf.test.ts) | yes | n/a: a lookup with no refusal case | yes | unit/group/tierOf.test.ts: rounds 0, -3, 8, 99 clamp. |
| `pvp/groupGauntlet.ts withEliminationRound` | [unit/group/withEliminationRound.test.ts](unit/group/withEliminationRound.test.ts) | yes | n/a: no refusal case | n/a: takes only stored entries | unit/group/withEliminationRound.test.ts: replace-not-duplicate, round order, status untouched. |
| `pvp/groupGauntlet.ts withRound` | [unit/modes/gauntletStandings.test.ts](unit/modes/gauntletStandings.test.ts) | yes | yes | n/a: takes only stored entries and the server's own log line |  |
| `pvp/groupRatings.ts isRatedId` | [unit/group/placementRating.test.ts](unit/group/placementRating.test.ts) | yes | yes | yes |  |
| `pvp/groupRatings.ts placementRatingChanges` | [unit/group/placementRating.test.ts](unit/group/placementRating.test.ts) | yes | yes | yes |  |
| `pvp/pvp.ts canCallOff` | [unit/pvp/callOff.test.ts](unit/pvp/callOff.test.ts) | yes | yes | yes |  |
| `pvp/pvp.ts canCallTime` | [unit/pvp/callTime.test.ts](unit/pvp/callTime.test.ts) | yes | yes | yes | unit/pvp/callTime.test.ts: deadline edge, live vs async, the late player, both late, no clock, stranger / empty id. |
| `pvp/pvp.ts canClaimForfeit` | [unit/pvp/claimForfeit.test.ts](unit/pvp/claimForfeit.test.ts) | yes | yes | yes |  |
| `pvp/pvp.ts cpuSides` | [unit/pvp/cpuSides.test.ts](unit/pvp/cpuSides.test.ts) | yes | yes | n/a: takes only the stored match row | unit/pvp/cpuSides.test.ts |
| `pvp/pvp.ts eloChange` | [unit/pvp/eloChange.test.ts](unit/pvp/eloChange.test.ts) | yes | yes | yes | unit/pvp/eloChange.test.ts: invalid = an impossible 100,000-point gap stays within K. |
| `pvp/pvp.ts flipSeries` | [unit/pvp/finishMatch.test.ts](unit/pvp/finishMatch.test.ts), [unit/pvp/flipSeries.test.ts](unit/pvp/flipSeries.test.ts), [unit/recap/seriesRecap.test.ts](unit/recap/seriesRecap.test.ts) | yes | n/a: a pure transform with no refusal case | n/a: series always comes from simulateSeries | unit/pvp/flipSeries.test.ts, X-Factor branch included. |
| `pvp/pvp.ts isMyMove` | [unit/pvp/whoseMove.test.ts](unit/pvp/whoseMove.test.ts) | yes | yes | yes |  |
| `pvp/pvp.ts makeJoinCode` | [unit/pvp/makeJoinCode.test.ts](unit/pvp/makeJoinCode.test.ts) | yes | n/a: no refusal case | n/a: rand is Math.random or injected by the caller | unit/pvp/makeJoinCode.test.ts: six chars, unambiguous alphabet, every char reachable. |
| `pvp/pvp.ts matchMode` | [unit/pvp/matchMode.test.ts](unit/pvp/matchMode.test.ts) | yes | yes | n/a: takes only the stored match row | unit/pvp/matchMode.test.ts: older match with no mode -> standard. |
| `pvp/pvp.ts missesToTakeover` | [unit/pvp/missesToTakeover.test.ts](unit/pvp/missesToTakeover.test.ts) | yes | n/a: no refusal case | n/a: takes a typed MatchFormat | unit/pvp/missesToTakeover.test.ts |
| `pvp/pvp.ts personalizeRecap` | [unit/recap/personalizeRecap.test.ts](unit/recap/personalizeRecap.test.ts), [unit/recap/seriesRecap.test.ts](unit/recap/seriesRecap.test.ts) | yes | yes | missing | Invalid path is only todo tests: names containing CPU or $ are mangled (violations.md). |
| `pvp/pvp.ts sealedPoolOf` | [unit/pvp/sealedPool.test.ts](unit/pvp/sealedPool.test.ts) | yes | yes | n/a: takes only the stored draft state | unit/pvp/sealedPool.test.ts: sad = no current player -> queue only. |
| `pvp/pvp.ts shotClockOf` | [unit/pvp/shotClockOf.test.ts](unit/pvp/shotClockOf.test.ts) | yes | n/a: no refusal case | yes | unit/pvp/shotClockOf.test.ts: unknown stored values fall back to 24. |
| `pvp/pvp.ts sideOf` | [unit/pvp/sideOf.test.ts](unit/pvp/sideOf.test.ts) | yes | yes | yes | unit/pvp/sideOf.test.ts. A null id (not reachable: every caller passes a signed-in user's id) would match a waiting match's empty guest seat. |
| `pvp/pvp.ts sidesOwing` | [unit/pvp/nominate.test.ts](unit/pvp/nominate.test.ts), [unit/pvp/whoseMove.test.ts](unit/pvp/whoseMove.test.ts) | yes | yes | n/a: takes only the stored match row | Nomination phase now covered (whoseMove.test.ts). |
| `pvp/pvp.ts viewFor` | [unit/pvp/matchView.test.ts](unit/pvp/matchView.test.ts) | yes | yes | yes |  |
| `pvp/pvpEngine.ts afterBidPatch` | [unit/pvp/claimForfeit.test.ts](unit/pvp/claimForfeit.test.ts), [unit/pvp/cpuSeat.test.ts](unit/pvp/cpuSeat.test.ts), [unit/pvp/roundBid.test.ts](unit/pvp/roundBid.test.ts), [unit/pvp/whoseMove.test.ts](unit/pvp/whoseMove.test.ts) | yes | yes | yes |  |
| `pvp/pvpEngine.ts afterListPatch` | [unit/pvp/sealedList.test.ts](unit/pvp/sealedList.test.ts) | yes | yes | yes |  |
| `pvp/pvpEngine.ts autoNominatePatch` | [unit/pvp/autoNominate.test.ts](unit/pvp/autoNominate.test.ts) | yes | yes | n/a: takes only the stored match row | unit/pvp/autoNominate.test.ts |
| `pvp/pvpEngine.ts autoPlacePatch` | [unit/pvp/cpuSeat.test.ts](unit/pvp/cpuSeat.test.ts), [unit/pvp/placeSlot.test.ts](unit/pvp/placeSlot.test.ts) | yes | yes | n/a: takes only the stored match row |  |
| `pvp/pvpEngine.ts cpuActionFor` | [unit/pvp/cpuSeat.test.ts](unit/pvp/cpuSeat.test.ts) | yes | yes | n/a: takes only the stored match row |  |
| `pvp/pvpEngine.ts cpuListFor` | [unit/pvp/cpuSeat.test.ts](unit/pvp/cpuSeat.test.ts) | yes | yes | n/a: takes only the stored match row |  |
| `pvp/pvpEngine.ts cpuNominationIdFor` | [unit/pvp/cpuNomination.test.ts](unit/pvp/cpuNomination.test.ts) | yes | yes | n/a: takes only the stored match row | unit/pvp/cpuNomination.test.ts. Its withSeed wrapper is redundant (brainNomination seeds itself), so removing it changes nothing. |
| `pvp/pvpEngine.ts deficitHandicap` | [unit/pvp/deficitHandicap.test.ts](unit/pvp/deficitHandicap.test.ts) | yes | yes | n/a: takes only the stored match row | unit/pvp/deficitHandicap.test.ts |
| `pvp/pvpEngine.ts finishWrites` | [unit/pvp/finishMatch.test.ts](unit/pvp/finishMatch.test.ts), [unit/pvp/sealedList.test.ts](unit/pvp/sealedList.test.ts) | yes | yes | yes | Deficit handicap path now covered (finishMatch.test.ts). |
| `pvp/pvpEngine.ts joinPatch` | [unit/pvp/joinMatch.test.ts](unit/pvp/joinMatch.test.ts) | yes | yes | yes |  |
| `pvp/pvpEngine.ts nominatePatch` | [unit/pvp/autoNominate.test.ts](unit/pvp/autoNominate.test.ts), [unit/pvp/cpuNomination.test.ts](unit/pvp/cpuNomination.test.ts), [unit/pvp/nominate.test.ts](unit/pvp/nominate.test.ts) | yes | yes | yes | unit/pvp/nominate.test.ts: wrong turn, wrong phase, finished match, held/drafted/unknown player, stranger, NaN/string id. |
| `pvp/pvpEngine.ts placePatch` | [unit/pvp/placeSlot.test.ts](unit/pvp/placeSlot.test.ts) | yes | yes | yes |  |
| `pvp/pvpEngine.ts resolveSealed` | [unit/cpu/brainSealedList.test.ts](unit/cpu/brainSealedList.test.ts), [unit/pvp/resolveSealed.test.ts](unit/pvp/resolveSealed.test.ts) | yes | yes | yes | unit/pvp/resolveSealed.test.ts (direct); the full flow is in sealedList.test.ts through afterListPatch. |
| `pvp/pvpEngine.ts sealedPool` | [unit/pvp/cpuSeat.test.ts](unit/pvp/cpuSeat.test.ts), [unit/pvp/sealedList.test.ts](unit/pvp/sealedList.test.ts), [unit/pvp/sealedPool.test.ts](unit/pvp/sealedPool.test.ts) | yes | n/a: no refusal case | n/a: takes only the stored draft state | Alias of sealedPoolOf; unit/pvp/sealedPool.test.ts checks it gives the same order. |
| `pvp/pvpEngine.ts validateBid` | [unit/pvp/roundBid.test.ts](unit/pvp/roundBid.test.ts) | yes | yes | yes |  |
| `pvp/pvpEngine.ts validateList` | [unit/pvp/sealedList.test.ts](unit/pvp/sealedList.test.ts) | yes | yes | yes | todo test: null and "3" amounts are accepted (violations.md). |
| `pvp/rating.ts expectedScore` | [unit/pvp/expectedScore.test.ts](unit/pvp/expectedScore.test.ts) | yes | n/a: a formula with no refusal case | yes | Invalid: edges of +-1e6 and +-Infinity stay 1 and 0. NaN not tested: no caller can pass it (ratings are database integers with defaults). |
| `pvp/rating.ts kFor` | [unit/pvp/ratingChange.test.ts](unit/pvp/ratingChange.test.ts) | yes | yes | yes | Invalid: negative and fractional game counts (ratingChange.test.ts). NaN not reachable. |
| `pvp/rating.ts ratingChange` | [unit/pvp/ratingChange.test.ts](unit/pvp/ratingChange.test.ts) | yes | yes | yes | Invalid: negative ratings, an impossible 100,000-point gap (ratingChange.test.ts). NaN not reachable. |

## Game rules: recap

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `recap/narrative.ts generateGameNarrative` | [unit/recap/gameNarrative.test.ts](unit/recap/gameNarrative.test.ts) | yes | yes | n/a: series always comes from simulateBlacktopSeries | unit/recap/gameNarrative.test.ts: sad = your loss, the loser's out-of-position player. Only caller is generateSeriesNarrative; could stop being exported. |
| `recap/narrative.ts generateSeriesNarrative` | [unit/recap/seriesRecap.test.ts](unit/recap/seriesRecap.test.ts) | yes | yes | n/a: "the series always comes from simulateSeries for the same two rosters" (seriesRecap.test.ts) |  |
| `recap/recapShared.ts recapFormatOf` | [unit/recap/recapFormat.test.ts](unit/recap/recapFormat.test.ts) | yes | yes | yes |  |
| `recap/recapShared.ts recapPlayers` | [unit/recap/recapPlayers.test.ts](unit/recap/recapPlayers.test.ts) | yes | yes | yes |  |
| `recap/recapShared.ts rulesForRoster` | [unit/recap/rulesForRoster.test.ts](unit/recap/rulesForRoster.test.ts) | yes | n/a: no refusal case | yes | unit/recap/rulesForRoster.test.ts; invalid = sizes 0/4/12 fall back to Standard. No callers outside recapShared.ts. |
| `recap/recapShared.ts splitRecap` | [unit/recap/recapHeadline.test.ts](unit/recap/recapHeadline.test.ts) | yes | yes | yes |  |

## Game rules: simulation

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `simulation/boxScore.ts apportion` | [unit/simulation/apportion.test.ts](unit/simulation/apportion.test.ts) | yes | yes | yes | sad: zero total, all-zero weights; invalid: negative total, no weights |
| `simulation/boxScore.ts seriesBoxScores` | [unit/simulation/boxScore.test.ts](unit/simulation/boxScore.test.ts) | yes | yes | yes | sad: out of position scores less; invalid: empty slots, empty team, zero score |
| `simulation/boxScore.ts topScorer` | [unit/simulation/topScorer.test.ts](unit/simulation/topScorer.test.ts) | yes | yes | yes | sad: tie keeps the first; invalid: no lines -> null |
| `simulation/draftBoxScores.ts draftBoxScores` | [unit/simulation/draftBoxScores.test.ts](unit/simulation/draftBoxScores.test.ts) | yes | yes | yes | sad: out of position; invalid: empty roster, no games |
| `simulation/luck.ts cachedSpread` | [unit/simulation/cachedSpread.test.ts](unit/simulation/cachedSpread.test.ts) | yes | yes | yes | cachedSpread.test.ts: best split by the given strength, remembered (second call with a different formula gets the first answer); sad: different kind / size / ratings worked out anew; invalid: no players = minSpread |
| `simulation/luck.ts luckWinProbability` | [unit/modes/blacktopSeries.test.ts](unit/modes/blacktopSeries.test.ts), [unit/simulation/luckWinProbability.test.ts](unit/simulation/luckWinProbability.test.ts), [unit/simulation/luckySeriesOdds.test.ts](unit/simulation/luckySeriesOdds.test.ts), [unit/simulation/luckyStrengths.test.ts](unit/simulation/luckyStrengths.test.ts), [unit/simulation/simulateSeries.test.ts](unit/simulation/simulateSeries.test.ts) | yes | yes | yes | sad: weaker side, spread under 5 counts as 5; invalid: zero/negative spread |
| `simulation/luck.ts playersOf` | [unit/simulation/playersOf.test.ts](unit/simulation/playersOf.test.ts) | yes | n/a: nothing is refused; empty slots are the edge case | yes | playersOf.test.ts: both rosters in order, empty slots left out; invalid: no rosters / only empty ones |
| `simulation/luck.ts spreadOf` | [unit/simulation/spreadOf.test.ts](unit/simulation/spreadOf.test.ts) | yes | yes | yes | spreadOf.test.ts: 2v2 split, exact over every split at 12 players; sad: shortcut (top half by rating) at 13, three players split 1 v 2, fewer than 2 players = minSpread; invalid: size 0 or negative = minSpread |
| `simulation/luck.ts standardSeatedStrength` | [unit/simulation/standardSeatedStrength.test.ts](unit/simulation/standardSeatedStrength.test.ts) | yes | yes | yes | standardSeatedStrength.test.ts: natural seating; sad: five centres pay 27 in penalties, missing players count 0; invalid: no players = 0 |
| `simulation/luck.ts standardSpread` | [unit/simulation/standardSpread.test.ts](unit/simulation/standardSpread.test.ts) | yes | yes | yes | standardSpread.test.ts: 90s v 70s = 20, best five across rosters, side/order independent; sad: empty slots count 0, re-rated players not served from the cache; invalid: empty rosters = minSpread |
| `simulation/simulation.ts luckySeriesOdds` | [unit/modes/fullGmSeries.test.ts](unit/modes/fullGmSeries.test.ts), [unit/simulation/luckySeriesOdds.test.ts](unit/simulation/luckySeriesOdds.test.ts) | yes | yes | n/a: file header: "An invalid spread (zero, negative, under 5) is covered in luckWinProbability.test.ts: this only passes it through." | sad: weaker user; two todo tests record a known bug (equal or near-equal strengths ignore the luck curve) |
| `simulation/simulation.ts luckyStrengths` | [unit/simulation/luckyStrengths.test.ts](unit/simulation/luckyStrengths.test.ts) | yes | yes | yes | luckyStrengths.test.ts: stretched around the same midpoint to the curve's odds; sad: weaker user stays weaker, a wide spread shrinks the gap; invalid/edge: equal strengths unchanged. The gap-0/near-0 bug stays as todo in luckySeriesOdds.test.ts |
| `simulation/simulation.ts scoreNoise` | [unit/simulation/scoreNoise.test.ts](unit/simulation/scoreNoise.test.ts) | yes | yes | n/a: takes a stream name; any string names a stream | scoreNoise.test.ts: mean 0, sd SCORE_SD, 68% within one sd over 4000 draws, seeded; sad: capped at exactly +/-3.5 sd (both caps hit over 40000 draws) |
| `simulation/simulation.ts seriesWinProbability` | [unit/simulation/luckyStrengths.test.ts](unit/simulation/luckyStrengths.test.ts), [unit/simulation/seriesWinProbability.test.ts](unit/simulation/seriesWinProbability.test.ts) | yes | yes | n/a: two numbers computed by the strength code | seriesWinProbability.test.ts: documented odds +1 63% / +3 79% / +5 90% / +9 99%, agrees with simulateGame over 400 series; sad: weaker user under half but helped by home court, equal teams ~54%. Only caller is luckyStrengths/luckySeriesOdds |
| `simulation/simulation.ts simulateGame` | [unit/simulation/seriesWinProbability.test.ts](unit/simulation/seriesWinProbability.test.ts), [unit/simulation/simulateGame.test.ts](unit/simulation/simulateGame.test.ts) | yes | yes | yes | simulateGame.test.ts (noiseScale 0 for exact scores): user home games 1/2/5/7 win by the bonus, 0.7 per strength point, noise scales with noiseScale; sad: CPU home 3/4/6, tie broken by a coin flip of one point; invalid: game outside 1-7 is a CPU home game |
| `simulation/simulation.ts simulateSeries` | [unit/progression/challengeSeries.test.ts](unit/progression/challengeSeries.test.ts), [unit/recap/seriesRecap.test.ts](unit/recap/seriesRecap.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/simulation/boxScore.test.ts](unit/simulation/boxScore.test.ts), [unit/simulation/draftBoxScores.test.ts](unit/simulation/draftBoxScores.test.ts), [unit/simulation/simulateSeries.test.ts](unit/simulation/simulateSeries.test.ts), [unit/simulation/xfactorSeries.test.ts](unit/simulation/xfactorSeries.test.ts) | yes | n/a: a series sim refuses nothing | yes | simulateSeries.test.ts: stops at four wins (4 and 7 game series seen), 2-2-1-1-1 home court, a +3 five wins at the luck curve's rate (0.91, not the raw 0.79) within 0.05 over 300 series, Gauntlet noise scale wins clearly more, seeded and replayed; invalid: two empty rosters still play to four |
| `simulation/simulation.ts teamStrength` | [unit/group/cpuSeats.test.ts](unit/group/cpuSeats.test.ts), [unit/group/gauntletStrength.test.ts](unit/group/gauntletStrength.test.ts), [unit/modes/modeStrength.test.ts](unit/modes/modeStrength.test.ts), [unit/simulation/teamStrength.test.ts](unit/simulation/teamStrength.test.ts) | yes | yes | yes | teamStrength.test.ts: average of natural five; sad: out-of-position penalty (centre at PG -12), empty slots count 0, penalty floors at 0; invalid: all-empty roster = 0 (an empty array gives NaN; no caller passes one) |
| `simulation/stats.ts categoryName` | [unit/progression/categoryName.test.ts](unit/progression/categoryName.test.ts) | yes | n/a: a name lookup; unknown ids are the invalid path | yes | invalid: an unknown pool id is title-cased |
| `simulation/stats.ts computeProfileStats` | [unit/progression/profileStats.test.ts](unit/progression/profileStats.test.ts) | yes | yes | yes | sad: no games, oldest-first order; invalid: ratings stored as strings |
| `simulation/stats.ts isHeadToHead` | [unit/simulation/isHeadToHead.test.ts](unit/simulation/isHeadToHead.test.ts) | yes | yes | yes | isHeadToHead.test.ts: pvp_async and pvp_live; sad: CPU modes; invalid: null/undefined/''/wrong case/'pvp'/trailing space |

## Game rules: site

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `site/activityFeed.ts isModeFilter` | [unit/site/activityModeFilter.test.ts](unit/site/activityModeFilter.test.ts) | yes | n/a: a type guard; every refusal is invalid input | yes | todo test: Object built-in names (toString, __proto__) pass (violations.md). |
| `site/activityFeed.ts modesFor` | [unit/site/activityModeFilter.test.ts](unit/site/activityModeFilter.test.ts) | yes | n/a: every accepted filter maps to its modes | yes | Invalid is a todo test: an unknown filter returns null, which means every mode (violations.md: modesFor treats an unknown filter as every mode). Latent: /api/admin/activity refuses unknown filters with isModeFilter first. |
| `site/activityFeed.ts opponentOf` | none | missing | missing | missing | Helper of toActivityGame, whose activityGame.test.ts covers every branch; a direct test would repeat it. No callers outside activityFeed.ts (could stop being exported). |
| `site/activityFeed.ts savedModeName` | [unit/site/savedModeName.test.ts](unit/site/savedModeName.test.ts) | yes | n/a: a lookup with no refusal case | yes | unit/site/savedModeName.test.ts: unknown/wrong-case/empty modes show as stored. |
| `site/activityFeed.ts scoreFor` | none | missing | missing | missing | Helper of toActivityGame, whose activityGame.test.ts covers won/lost/malformed scores; a direct test would repeat it. No callers outside activityFeed.ts (could stop being exported). |
| `site/activityFeed.ts toActivityGame` | [unit/site/activityGame.test.ts](unit/site/activityGame.test.ts) | yes | yes | yes |  |
| `site/analyticsReport.ts accountsFor` | [unit/site/analyticsAudienceTotals.test.ts](unit/site/analyticsAudienceTotals.test.ts) | yes | n/a: "Every audience is allowed and every day has both sets of totals; a quiet day is just the happy path with zeros." (analyticsAudienceTotals.test.ts) | n/a: "the audience is a closed type; /api/admin/activity and the analytics page only pass people, ai or all (the route refuses others)" (analyticsAudienceTotals.test.ts) |  |
| `site/analyticsReport.ts buildAnalyticsReport` | [unit/site/analyticsReport.test.ts](unit/site/analyticsReport.test.ts) | yes | yes | yes |  |
| `site/analyticsReport.ts dayRange` | [unit/site/analyticsDayRange.test.ts](unit/site/analyticsDayRange.test.ts) | yes | yes | yes |  |
| `site/analyticsReport.ts easternDayHour` | [unit/site/easternDayHour.test.ts](unit/site/easternDayHour.test.ts) | yes | yes | yes |  |
| `site/funnelReport.ts buildFunnelReport` | [unit/site/funnelReport.test.ts](unit/site/funnelReport.test.ts) | yes | yes | yes | todo test: a day is skipped after clocks spring forward (violations.md). |
| `site/funnelReport.ts dayKey` | [unit/site/funnelDayKey.test.ts](unit/site/funnelDayKey.test.ts) | yes | n/a: date formatting with no refusal case | yes | unit/site/funnelDayKey.test.ts: EST/EDT boundaries, offset times, a non-date gives no day key. No callers outside funnelReport.ts (could stop being exported). |

## Game rules: top level

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `gameRecord.ts buildGameRecord` | [unit/savedGame/buildGameRecord.test.ts](unit/savedGame/buildGameRecord.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts) | yes | yes | n/a: rosters, history and series come from the engine | buildGameRecord.test: fields, both rosters, chemistry in final ratings, challenge_week only when given; sad = loss written winner-first, no recap -> nulls, two-decimal rounding. |
| `gameRecord.ts formatSeriesResult` | [unit/savedGame/formatSeriesResult.test.ts](unit/savedGame/formatSeriesResult.test.ts) | yes | yes | n/a: SeriesResult is built by the simulation | Helper of buildGameRecord; could stop being exported. |
| `gameRecord.ts serializeDraftHistory` | [unit/savedGame/serializeDraftHistory.test.ts](unit/savedGame/serializeDraftHistory.test.ts) | yes | n/a: field-by-field copy, nothing treated specially | n/a: takes the draft engine's own state, never player input | serializeDraftHistory.test (direct); saveDraftHistory.test covers the historyOf wrapper on a played draft. |
| `gameRecord.ts serializeRoster` | [unit/savedGame/serializeRoster.test.ts](unit/savedGame/serializeRoster.test.ts) | yes | yes | n/a: takes the draft engine's own state, never player input | Sad = empty slots skipped, no team -> null. Helper of buildGameRecord; could stop being exported. |
| `gameRecord.ts serializeSeriesLog` | [unit/savedGame/serializeSeriesLog.test.ts](unit/savedGame/serializeSeriesLog.test.ts) | yes | n/a: field-by-field copy, nothing treated specially | n/a: SeriesResult is built by the simulation | Helper of buildGameRecord; could stop being exported. |
| `rng.ts currentSeed` | [unit/simulation/seedBrowserGame.test.ts](unit/simulation/seedBrowserGame.test.ts), [unit/simulation/withSeed.test.ts](unit/simulation/withSeed.test.ts) | yes | yes | n/a: takes no input |  |
| `rng.ts random` | [unit/cpu/brainBid.test.ts](unit/cpu/brainBid.test.ts), [unit/cpu/brainSealedList.test.ts](unit/cpu/brainSealedList.test.ts), [unit/pvp/makeJoinCode.test.ts](unit/pvp/makeJoinCode.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/simulation/random.test.ts](unit/simulation/random.test.ts), [unit/simulation/restartStreams.test.ts](unit/simulation/restartStreams.test.ts), [unit/simulation/seedBrowserGame.test.ts](unit/simulation/seedBrowserGame.test.ts), [unit/simulation/withSeed.test.ts](unit/simulation/withSeed.test.ts) | yes | yes | n/a: stream is a name the code builds | Sad = unseeded draws come from Math.random, seeded ones never touch it (random.test). |
| `rng.ts restartStreams` | [unit/simulation/restartStreams.test.ts](unit/simulation/restartStreams.test.ts) | yes | yes | n/a: prefix comes from code constants | restartStreams.test: prefix streams replay; other streams (even alike-named) carry on; unmatched prefix / unseeded do nothing. |
| `rng.ts seedBrowserGame` | [unit/simulation/seedBrowserGame.test.ts](unit/simulation/seedBrowserGame.test.ts) | yes | yes | n/a: argument is a seed string or null, both tested |  |
| `rng.ts withSeed` | [api/group/bid.test.ts](api/group/bid.test.ts), [api/group/list.test.ts](api/group/list.test.ts), [unit/cpu/brainBid.test.ts](unit/cpu/brainBid.test.ts), [unit/cpu/brainSealedList.test.ts](unit/cpu/brainSealedList.test.ts), [unit/cpu/groupSeatBid.test.ts](unit/cpu/groupSeatBid.test.ts), [unit/cpu/mysteryDraft.test.ts](unit/cpu/mysteryDraft.test.ts), [unit/cpu/mysteryHintChoice.test.ts](unit/cpu/mysteryHintChoice.test.ts), [unit/cpu/mysteryView.test.ts](unit/cpu/mysteryView.test.ts), [unit/cpu/sealedList.test.ts](unit/cpu/sealedList.test.ts), [unit/cpu/sealedListWith.test.ts](unit/cpu/sealedListWith.test.ts), [unit/cpu/standardBid.test.ts](unit/cpu/standardBid.test.ts), [unit/cpu/standardBidLevels.test.ts](unit/cpu/standardBidLevels.test.ts), [unit/draft/advanceAfterReveal.test.ts](unit/draft/advanceAfterReveal.test.ts), [unit/draft/bestSlotForPosition.test.ts](unit/draft/bestSlotForPosition.test.ts), [unit/draft/createDraft.test.ts](unit/draft/createDraft.test.ts), [unit/draft/createDraftFromPool.test.ts](unit/draft/createDraftFromPool.test.ts), [unit/draft/pickSlotFromOptions.test.ts](unit/draft/pickSlotFromOptions.test.ts), [unit/draft/resolveRound.test.ts](unit/draft/resolveRound.test.ts), [unit/draft/settle.test.ts](unit/draft/settle.test.ts), [unit/group/bracket.test.ts](unit/group/bracket.test.ts), [unit/group/cpuSeats.test.ts](unit/group/cpuSeats.test.ts), [unit/group/createGroupDraft.test.ts](unit/group/createGroupDraft.test.ts), [unit/group/drawGroupPool.test.ts](unit/group/drawGroupPool.test.ts), [unit/group/groupBidders.test.ts](unit/group/groupBidders.test.ts), [unit/group/groupOpenSlots.test.ts](unit/group/groupOpenSlots.test.ts), [unit/group/groupPlacement.test.ts](unit/group/groupPlacement.test.ts), [unit/group/legacyGroupRating.test.ts](unit/group/legacyGroupRating.test.ts), [unit/group/roundBids.test.ts](unit/group/roundBids.test.ts), [unit/group/sealedDraft.test.ts](unit/group/sealedDraft.test.ts), [unit/modes/assignTraits.test.ts](unit/modes/assignTraits.test.ts), [unit/modes/blacktopGame.test.ts](unit/modes/blacktopGame.test.ts), [unit/modes/blacktopSeries.test.ts](unit/modes/blacktopSeries.test.ts), [unit/modes/createMatchDraft.test.ts](unit/modes/createMatchDraft.test.ts), [unit/modes/createPackageDraft.test.ts](unit/modes/createPackageDraft.test.ts), [unit/modes/createSoloModeDraft.test.ts](unit/modes/createSoloModeDraft.test.ts), [unit/modes/deficitBudget.test.ts](unit/modes/deficitBudget.test.ts), [unit/modes/downhill.test.ts](unit/modes/downhill.test.ts), [unit/modes/drawPairs.test.ts](unit/modes/drawPairs.test.ts), [unit/modes/expandPackageRoster.test.ts](unit/modes/expandPackageRoster.test.ts), [unit/modes/fullGmSeries.test.ts](unit/modes/fullGmSeries.test.ts), [unit/modes/gauntletRound.test.ts](unit/modes/gauntletRound.test.ts), [unit/modes/mysteryBidAfterHints.test.ts](unit/modes/mysteryBidAfterHints.test.ts), [unit/modes/mysteryRedact.test.ts](unit/modes/mysteryRedact.test.ts), [unit/modes/nominationDraft.test.ts](unit/modes/nominationDraft.test.ts), [unit/modes/playXFactorSeries.test.ts](unit/modes/playXFactorSeries.test.ts), [unit/modes/secondPrice.test.ts](unit/modes/secondPrice.test.ts), [unit/modes/simulateGmGame.test.ts](unit/modes/simulateGmGame.test.ts), [unit/modes/simulateMatchSeries.test.ts](unit/modes/simulateMatchSeries.test.ts), [unit/modes/startingBudgets.test.ts](unit/modes/startingBudgets.test.ts), [unit/modes/withXFactor.test.ts](unit/modes/withXFactor.test.ts), [unit/modes/xfactorGame.test.ts](unit/modes/xfactorGame.test.ts), [unit/players/getPool.test.ts](unit/players/getPool.test.ts), [unit/players/pickRandomPool.test.ts](unit/players/pickRandomPool.test.ts), [unit/players/poolDraw.test.ts](unit/players/poolDraw.test.ts), [unit/players/poolSize.test.ts](unit/players/poolSize.test.ts), [unit/players/shuffle.test.ts](unit/players/shuffle.test.ts), [unit/progression/challengeSeries.test.ts](unit/progression/challengeSeries.test.ts), [unit/pvp/makeJoinCode.test.ts](unit/pvp/makeJoinCode.test.ts), [unit/pvp/resolveSealed.test.ts](unit/pvp/resolveSealed.test.ts), [unit/recap/gameNarrative.test.ts](unit/recap/gameNarrative.test.ts), [unit/recap/seriesRecap.test.ts](unit/recap/seriesRecap.test.ts), [unit/savedGame/rebuild.test.ts](unit/savedGame/rebuild.test.ts), [unit/savedGame/saveDraftHistory.test.ts](unit/savedGame/saveDraftHistory.test.ts), [unit/simulation/boxScore.test.ts](unit/simulation/boxScore.test.ts), [unit/simulation/draftBoxScores.test.ts](unit/simulation/draftBoxScores.test.ts), [unit/simulation/random.test.ts](unit/simulation/random.test.ts), [unit/simulation/restartStreams.test.ts](unit/simulation/restartStreams.test.ts), [unit/simulation/scoreNoise.test.ts](unit/simulation/scoreNoise.test.ts), [unit/simulation/seedBrowserGame.test.ts](unit/simulation/seedBrowserGame.test.ts), [unit/simulation/seriesWinProbability.test.ts](unit/simulation/seriesWinProbability.test.ts), [unit/simulation/simulateGame.test.ts](unit/simulation/simulateGame.test.ts), [unit/simulation/simulateSeries.test.ts](unit/simulation/simulateSeries.test.ts), [unit/simulation/withSeed.test.ts](unit/simulation/withSeed.test.ts), [unit/simulation/xfactorSeries.test.ts](unit/simulation/xfactorSeries.test.ts) | yes | yes | yes |  |
| `types.ts poolEntryToPlayer` | [unit/players/poolEntryToPlayer.test.ts](unit/players/poolEntryToPlayer.test.ts) | yes | yes | n/a: entries come from generated pool data | poolEntryToPlayer.test: fields copied, pool team first and not repeated; sad = a pool team not in the list still first. Also checked via getPool in players/getPool.test. |

## Database: 00-setup.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table one_time_updates` | [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts), [db/setup/oneTimeUpdates.test.ts](db/setup/oneTimeUpdates.test.ts) | yes | yes | yes | server records an id (done_at stamped); the same id can't be recorded twice; visitors/players refused (privileges + real calls); null id refused |

## Database: 01-profiles.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table admins` | [db/profiles/admins.test.ts](db/profiles/admins.test.ts) | yes | yes | yes | db/profiles/admins: server reads the list; no anon/authenticated privilege (has_table_privilege), a player can't read it or add themselves, a visitor can't read it; unknown account (FK) and duplicate refused; account deletion cascades |
| `table profiles` | [db/economy/awardCoinsServer.test.ts](db/economy/awardCoinsServer.test.ts), [db/profiles/profileWrites.test.ts](db/profiles/profileWrites.test.ts), [db/profiles/searchProfiles.test.ts](db/profiles/searchProfiles.test.ts), [db/profiles/signUp.test.ts](db/profiles/signUp.test.ts), [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts) | yes | yes | yes | db/profiles/profileWrites: a player edits own name/avatar/username/email setting; can't change coins, purchases, unlocks, streaks, titles, id or created_at (column grants); update to another's row changes nothing; visitor can't update; player can't delete; username unique and display_name not null enforced. todo (violations.md): name length and username format are only checked in the browser. Reads: db/profiles/searchProfiles; insert: db/profiles/signUp |
| `function get_profile_by_username()` | [db/profiles/getProfileByUsername.test.ts](db/profiles/getProfileByUsername.test.ts), [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts) | yes | yes | yes | db/profiles/getProfileByUsername: returns exactly the public card (no coins, purchases, streak, email setting); case/space-insensitive; unknown username -> null (the sad path: open to visitors and players by design); a LIKE pattern, empty and null -> null |
| `function handle_new_user()` | [db/profiles/signUp.test.ts](db/profiles/signUp.test.ts) | yes | yes | yes | db/profiles/signUp (unchanged) |

## Database: 02-games.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table games` | [db/games/gameWrites.test.ts](db/games/gameWrites.test.ts), [db/games/savedModes.test.ts](db/games/savedModes.test.ts) | yes | yes | yes | db/games/gameWrites: own insert stored, public read; sad: insert for another player (RLS), visitor insert, update result/rating columns, delete; invalid: series_result format, recap_source, not-nulls (modes in db/games/savedModes). todo: a player can insert a game with the server's rating columns preset |
| `function get_challenge_leaderboard()` | [db/games/getChallengeLeaderboard.test.ts](db/games/getChallengeLeaderboard.test.ts), [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts) | yes | yes | yes | db/games/getChallengeLeaderboard: best run per player, margin sign, tie-break, attempts/tries, public columns, visitor grant; sad: unweekly games never listed; invalid: null week, limit floor/default 50/cap 200 |
| `function get_leaderboard()` | [db/games/getLeaderboard.test.ts](db/games/getLeaderboard.test.ts), [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts) | yes | yes | yes | db/games/getLeaderboard: ordering (net wins, win %), Standard CPU games only, public columns, visitor grant; sad: under the minimum games left off; invalid: limit floor/cap 100, null min/limit defaults (5, 10) |
| `function get_player_title_stats()` | [db/games/getPlayerTitleStats.test.ts](db/games/getPlayerTitleStats.test.ts) | yes | yes | yes | db/games/getPlayerTitleStats: server gets record/sweeps/comebacks/heartbreakers/fav pool/best and worst winning team, zero-games row; sad: anon/authenticated have no execute and calls are refused; invalid: unknown/null id -> no rows, non-uuid refused |

## Database: 03-ratings.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table cpu_ratings` | [db/ratings/bumpCpuRating.test.ts](db/ratings/bumpCpuRating.test.ts), [db/ratings/cpuRatings.test.ts](db/ratings/cpuRatings.test.ts) | yes | yes | n/a: the browser writes nothing; the server writes only through bump_cpu_rating() (its bad arguments tested there) | db/ratings/cpuRatings: visitors and players read; players and visitors can't update, insert or delete a level |
| `table ratings` | [db/ratings/bumpRating.test.ts](db/ratings/bumpRating.test.ts), [db/ratings/ratings.test.ts](db/ratings/ratings.test.ts) | yes | yes | n/a: the browser writes nothing; the server writes only through bump_rating() (its bad arguments tested there) | db/ratings/ratings: visitors and players read; a player can't raise, add or delete a rating; visitors can't write |
| `function bump_cpu_rating()` | [db/ratings/bumpCpuRating.test.ts](db/ratings/bumpCpuRating.test.ts), [db/ratings/cpuRatings.test.ts](db/ratings/cpuRatings.test.ts) | yes | yes | yes | db/ratings/bumpCpuRating: win/loss move that level only and return the new rating; sad: no execute for anon/authenticated and calls refused, unknown level not created (null); invalid: null change refused, null mode changes nothing |
| `function bump_rating()` | [db/ratings/bumpRating.test.ts](db/ratings/bumpRating.test.ts), [db/ratings/ratings.test.ts](db/ratings/ratings.test.ts) | yes | yes | yes | db/ratings/bumpRating: first game starts at 1000+change, loss adds negative change, consecutive bumps add up (sequential, not concurrent); sad: no execute for anon/authenticated and calls refused; invalid: unknown account (FK), null change/mode refused. Not used by match resign (upserts ratings directly) |

## Database: 04-matches.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table match_bids` | [db/matches/matchBids.test.ts](db/matches/matchBids.test.ts) | yes | yes | n/a: only keys and not-nulls; the server validates bids before storing them | db/matches/matchBids: bidder reads own bid (list included); opponent can't read it with only one bid in, after both are in, or after the match is done; stranger and visitor read none; player insert/update refused; browsers hold select only |
| `table match_hints` | [db/matches/matchHints.test.ts](db/matches/matchHints.test.ts) | yes | yes | n/a: only keys and not-nulls | db/matches/matchHints: buyer reads own hints; opponent, stranger and visitor read none; player insert refused; browsers hold select only |
| `table match_secret_states` | [db/matches/matchSecretStates.test.ts](db/matches/matchSecretStates.test.ts), [db/matches/peekMatch.test.ts](db/matches/peekMatch.test.ts) | yes | yes | n/a: only keys and not-nulls | db/matches/matchSecretStates: server reads the real Mystery draft; a player in the match and a visitor are refused (permission denied); a player can't insert the next version (the lock); no browser privileges |
| `table match_secrets` | [db/matches/matchSecrets.test.ts](db/matches/matchSecrets.test.ts), [db/matches/peekMatch.test.ts](db/matches/peekMatch.test.ts) | yes | yes | n/a: only a key and the seed | db/matches/matchSecrets: server reads the seed; a player in the match and a visitor are refused (permission denied); a player can't replace it; no browser privileges |
| `table matches` | [db/matches/matches.test.ts](db/matches/matches.test.ts) | yes | yes | yes | db/matches/matches: host and guest read their match, invitee reads a cancelled challenge, any signed-in player reads a waiting one; stranger can't read active/done/forfeit/cancelled; visitor reads none; update/insert refused; browsers hold select only; invalid: status/format/visibility/mode checks and unique code. Any signed-in player can read every waiting match, private ones included (DESIGN.md says so) |
| `function peek_match()` | [db/matches/peekMatch.test.ts](db/matches/peekMatch.test.ts), [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts) | yes | yes | yes | db/matches/peekMatch: visitor and stranger peek a waiting (private) match; no seed, hidden Mystery draft or bid in the result; active/done/forfeit/cancelled return nothing; unknown or null id returns nothing; a non-uuid is refused |

## Database: 05-groups.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table group_gauntlet_rounds` | [db/groups/groupGauntletRounds.test.ts](db/groups/groupGauntletRounds.test.ts) | yes | yes | n/a: only keys and not-nulls | db/groups/groupGauntletRounds: server reads finished rounds; player and visitor refused; player insert refused; no browser privileges |
| `table group_gauntlet_runs` | [db/groups/groupGauntletRuns.test.ts](db/groups/groupGauntletRuns.test.ts) | yes | yes | n/a: only keys and not-nulls | db/groups/groupGauntletRuns: server reads a run; the player (own run), another member and a visitor are refused; update refused; no browser privileges |
| `table group_lists` | [db/groups/groupLists.test.ts](db/groups/groupLists.test.ts), [db/groups/peekGroup.test.ts](db/groups/peekGroup.test.ts) | yes | yes | n/a: only keys and not-nulls | db/groups/groupLists: member reads own list; while live a member can't read the host's or a guest's list; after done still own only; seatless host reads none; stranger and visitor read none; update refused; browsers hold select only |
| `table group_matches` | [db/groups/groupMatches.test.ts](db/groups/groupMatches.test.ts) | yes | yes | yes | db/groups/groupMatches: seated member, seatless host, any player (public waiting), visitor (done) read; stranger can't read private waiting or public active; visitor can't read waiting/active/cancelled; host update refused; browsers hold select only; invalid: size 1/9/null, status/mode/format/pace/visibility checks |
| `table group_members` | [db/groups/groupMembers.test.ts](db/groups/groupMembers.test.ts) | yes | yes | n/a: only keys and not-nulls | db/groups/groupMembers: a member reads every seat (guests included); insert/update (submitted, place)/delete refused; browsers hold select only. Read-by-everyone (using (true)) is the tracked violations.md gap and isn't pinned as intent |
| `table group_round_bids` | [db/groups/groupRoundBids.test.ts](db/groups/groupRoundBids.test.ts), [db/groups/peekGroup.test.ts](db/groups/peekGroup.test.ts) | yes | yes | n/a: only keys and not-nulls | db/groups/groupRoundBids: member reads own bid; can't read others' this turn or after the turn and match resolve; stranger and visitor read none; insert refused; browsers hold select only |
| `table group_secrets` | [db/groups/groupSecrets.test.ts](db/groups/groupSecrets.test.ts), [db/groups/peekGroup.test.ts](db/groups/peekGroup.test.ts) | yes | yes | n/a: only a key and the seed | db/groups/groupSecrets: server reads the seed; seated member and visitor refused; update refused; no browser privileges |
| `table guest_tokens` | [db/groups/guestTokens.test.ts](db/groups/guestTokens.test.ts), [db/groups/peekGroup.test.ts](db/groups/peekGroup.test.ts) | yes | yes | n/a: only keys and not-nulls | db/groups/guestTokens: server reads a token; a member of the guest's group and a visitor are refused; visitor insert refused; no browser privileges |
| `function find_by_code()` | [db/groups/findByCode.test.ts](db/groups/findByCode.test.ts), [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts) | yes | yes | yes | db/groups/findByCode: lower-case group code (visitor) and match code (player) found with the right kind; codes of started/ended games find nothing; unknown, partial, empty, null and wildcard codes find nothing |
| `function is_group_member()` | [db/groups/isGroupMember.test.ts](db/groups/isGroupMember.test.ts), [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts) | yes | yes | yes | db/groups/isGroupMember: seated player true; seated elsewhere, seatless host, visitor false; unknown or null id false; non-uuid refused |
| `function peek_group()` | [db/groups/peekGroup.test.ts](db/groups/peekGroup.test.ts), [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts) | yes | yes | yes | db/groups/peekGroup: visitor peeks a waiting private group with seats in join order; empty group gives []; no seed, guest token, list or round bid in the result; active/done/cancelled return nothing; unknown or null id returns nothing; non-uuid refused |

## Database: 06-social.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table challenges` | [db/social/challenges.test.ts](db/social/challenges.test.ts) | yes | yes | yes | visitor reads; player creates own; another claims (challenger columns). Refused: create in another's name, visitor create, creator self-claim, reclaim, claim as another, creator-side edit, delete. todo: insert can name its own challenger (violations.md). Creator/challenger names and ratings come from the browser (untested by design) |
| `table chat_messages` | [db/social/chatMessages.test.ts](db/social/chatMessages.test.ts) | yes | yes | yes | send-as-self, visitor read, no edit/delete, 1-500 length, one-parent, match FK tested. todo: non-participants can post in any match/group chat (violations.md). display_name from browser is a known gap, untested |
| `table friendships` | [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts), [db/social/friendships.test.ts](db/social/friendships.test.ts), [db/social/sendFriendRequest.test.ts](db/social/sendFriendRequest.test.ts) | yes | yes | yes | both players read; stranger/visitor can't; no direct insert/update/delete privilege; self-friendship, reversed-pair duplicate, bad status and unknown account refused |
| `table global_chat` | [db/social/globalChat.test.ts](db/social/globalChat.test.ts) | yes | yes | yes | send-as-self, visitor read, no edit/delete, 1-500 length, unknown account. user_name from browser is a known gap, untested |
| `table in_app_notifications` | [db/social/notifications.test.ts](db/social/notifications.test.ts) | yes | yes | yes | recipient reads own; server creates unread; others/visitors read nothing; players can't create, mark read or delete; type check, title not-null and FK tested. Production's 'not valid' constraint state isn't reproducible here |
| `function accept_friend_request()` | [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts), [db/social/acceptFriendRequest.test.ts](db/social/acceptFriendRequest.test.ts) | yes | yes | yes | addressee accepts; sender/stranger refused; declined can't be accepted; visitor has no execute; unknown/null id -> Not found |
| `function decline_friend_request()` | [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts), [db/social/declineFriendRequest.test.ts](db/social/declineFriendRequest.test.ts) | yes | yes | yes | addressee declines; sender/stranger refused; visitor has no execute; unknown/null id -> Not found. Declining an already-accepted friendship is allowed (no status check) and untested |
| `function get_friends()` | [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts), [db/social/getFriends.test.ts](db/social/getFriends.test.ts) | yes | yes | n/a: the only argument is for_user, which the app never passes; passing another id is the known gap (todo test) | lists caller's friendships both ways with names; empty list not null; others' friendships left out; visitor has no execute. todo: for_user returns any player's list (violations.md) |
| `function remove_friend()` | [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts), [db/social/removeFriend.test.ts](db/social/removeFriend.test.ts) | yes | yes | yes | either side removes; stranger refused; visitor has no execute; unknown/null id -> Not found |
| `function send_friend_request()` | [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts), [db/social/sendFriendRequest.test.ts](db/social/sendFriendRequest.test.ts) | yes | yes | yes | new pending request; reverse pending accepts; declined can be resent; duplicate and already-friends change nothing; visitor has no execute; self, unknown account and null target refused |

## Database: 07-economy.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table coin_awards` | [db/economy/coinAwards.test.ts](db/economy/coinAwards.test.ts) | yes | yes | yes | db/economy/coinAwards: server records and reads; same (user, source, ref) refused and the first kept, another ref allowed; no anon/authenticated privilege, player can't record or read own ledger, visitor can't either; amount 0/negative, null amount/day and unknown player refused |
| `table email_sends` | [db/economy/emailSends.test.ts](db/economy/emailSends.test.ts) | yes | yes | yes | db/economy/emailSends: server logs and reads; same (user, kind, day) refused, next day / other kind allowed; no anon/authenticated privilege, player and visitor can't read or log; null kind/day and unknown player refused |
| `function award_coins_server()` | [db/economy/awardCoinsServer.test.ts](db/economy/awardCoinsServer.test.ts) | yes | yes | yes | db/economy/awardCoinsServer: server adds to that player only; execute off for anon/authenticated (has_function_privilege) and calls as player/visitor refused; unknown id changes no one; null amount refused. todo (violations.md): a negative amount is accepted. Once-only is the ledger's job (db/economy/coinAwards) |
| `function update_daily_streak()` | [db/economy/updateDailyStreak.test.ts](db/economy/updateDailyStreak.test.ts) | yes | yes | yes | db/economy/updateDailyStreak (clock frozen at an hour where Eastern and UTC dates differ): first visit, Eastern yesterday continues, best only rises; same day no change, missed day resets; execute off for anon/authenticated and calls refused; unknown id changes no one; a last date after today is left alone |

## Database: 08-franchise.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table franchise_checkins` | [db/franchise/checkins.test.ts](db/franchise/checkins.test.ts) | yes | yes | yes | db/franchise/checkins: GM reads own; sad: can't see another's, visitor sees none, can't insert/update/delete own days; invalid: same day twice refused (primary key) |
| `table franchise_lots` | [db/franchise/lots.test.ts](db/franchise/lots.test.ts) | yes | yes | yes | db/franchise/lots: public read, server relists a slot after claim/drop; sad: second open lot per month+slot refused (franchise_lots_open_slot_idx), players/visitors can't claim, list or remove; invalid: missing player/price, claim by a non-profile (FK) |
| `table franchise_results` | [db/franchise/results.test.ts](db/franchise/results.test.ts) | yes | yes | yes | db/franchise/results: public read; sad: players can't update champion, insert or delete results, visitors can't delete; invalid: second result for a month (primary key), missing standings/bracket |
| `table franchise_teams` | [db/franchise/teams.test.ts](db/franchise/teams.test.ts) | yes | yes | yes | db/franchise/teams: public read; sad: a player can't change roster/spent, insert their own team, delete a rival's; visitors can't write; invalid: second team for a GM in a month (primary key) |

## Database: 09-site.sql

| Action | Tests | Happy | Sad | Invalid | Notes |
|---|---|---|---|---|---|
| `table daily_tournaments` | [db/site/dailyTournaments.test.ts](db/site/dailyTournaments.test.ts) | yes | yes | yes | visitor and player read; server creates; players can't create/change/delete; visitor has no write privilege; one per week; status check; pool_id not-null. todo: CPU winner id can't be saved (violations.md) |
| `table funnel_events` | [db/site/funnelEvents.test.ts](db/site/funnelEvents.test.ts) | yes | yes | yes | server inserts (props default {}); visitors/players refused (privileges + real calls); vid and event not-null |
| `table poll_votes` | [db/schema/securityRules.test.ts](db/schema/securityRules.test.ts), [db/site/pollVotes.test.ts](db/site/pollVotes.test.ts) | yes | yes | yes | server records vote; next day allowed; second vote same day ignored by the route's on-conflict write and refused by a plain insert; visitors/players refused; choice in (0,1); voter not-null |
