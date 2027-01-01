# Database design

Courtside GM runs on Supabase Postgres. This document describes every table, function and policy in the `public` schema as production has it (checked against the audit of 2026-11-28), which part of the app reads and writes each table, and how to build a fresh database.

Rules for changing anything here: [db/CLAUDE.md](CLAUDE.md).

---

## 1. Folders

| Folder | Holds | Runs on |
|---|---|---|
| `schema/` | The database as it is, one file per area, in run order | A fresh database (all files, in order) |
| `seed/` | Starting data: bot accounts, CPU ratings, admins | A fresh database, after `schema/` |
| `changes/` | Dated scripts that bring an existing database (production) up to `schema/` | Production, once each, in order |
| `tools/` | Read-only checks: `schema-audit.sql`, `definitions.sql` | Any database, any time |

## 2. Building a fresh database

In the Supabase SQL Editor (or `psql`), in this order:

1. `schema/00-setup.sql` through `schema/10-realtime.sql`, in number order.
2. `seed/bots.sql`, `seed/cpu-ratings.sql`, then `seed/cpu-ratings-tuned.sql`.
3. `seed/admins.sql`, with your email typed in the editor (never committed).
4. Turn on Google sign-in (Authentication → Providers) and set the Site URL.

Every file is safe to run again. Files in `changes/` are **not** needed on a fresh database; `schema/` already includes them.

Dependencies behind the order: `01-profiles` comes first because almost everything references `profiles`. `06-social` needs `04-matches` and `05-groups` (match chat). `09-site` needs `05-groups` (tournaments). `10-realtime` needs every table it publishes.

## 3. Conventions

- **RLS is on for every table.** A table with no policies is server only: the service role (used by `app/api/` and server modules) bypasses RLS; browsers get nothing.
- **Grants follow the app, not Supabase's defaults.** Every table script starts with `revoke all … from anon, authenticated` and grants back only what the browser does. Column grants limit which columns a player may update.
- **`SECURITY DEFINER` functions** pin `search_path`, check the caller with `auth.uid()` where it matters, and grant `execute` only to the roles that call them.
- **Naming:** lowercase SQL, `public.` prefix, indexes `<table>_<columns>_idx`, policies as a sentence ("Players read own bids").
- **Eastern time:** "day" columns (`coin_awards.day`, `email_sends.day`, `poll_votes.poll`) are Eastern dates as text, e.g. `2026-11-25`, matching `currentDay()` in `src/domain/progression/missions.ts`.

Who writes, in the tables below: **Server** = API routes and server modules with the service role. **Browser** = the signed-in player through RLS. **Read** shows who can read rows.

---

## 4. Tables

### 00 Setup

| Table | Purpose | Writes | Read |
|---|---|---|---|
| `one_time_updates` | Ids of one-time data updates already done (e.g. `rating-scale-x3`, the 2026-11 rating stretch), so they never run twice | Server / SQL Editor | Server |

### 01 Profiles

| Table | Purpose | Writes | Read |
|---|---|---|---|
| `profiles` | One row per account: name, username, look (`avatar_url`: a practice kit, drawn at random by the signup trigger, and what's worn; src/domain/progression/cosmetics.ts), GM title, coins, purchases, pool unlocks, streak, email setting. PK `id` → `auth.users` (cascade) | Signup trigger; Browser: `display_name`, `avatar_url`, `username`, `email_notifications` only; Server: everything else. Checks: GM name 2–24 characters, username 2–24 lowercase letters and digits, coins never below zero | Everyone: `id`, `display_name`, `avatar_url`, `username`, `gm_title`, `gm_title_reason`, `streak_count`. The player: their whole row, through `get_my_profile()` |
| `admins` | Accounts that may open `/admin` (`requireAdmin`) | SQL Editor (`seed/admins.sql`) | Server |
| `notifiable_users` (view) | Players with email on and an address: `id`, `display_name`, `email` | — | Server (`src/server/sendEmail.ts`, email crons) |

- Signup: trigger `on_auth_user_created` on `auth.users` runs `handle_new_user()`, which inserts a profile named "First L." (cut to 24 characters; "GM" when the name is under 2). The browser (`src/hooks/AuthContext.tsx`) then sets the short GM name and username.
- `email_notifications` defaults to **true**. Unsubscribe links set it to false.
- `username` is unique.

### 02 Games

| Table | Purpose | Writes | Read |
|---|---|---|---|
| `games` | Every finished game against the CPU, in any mode, and each player's side of a finished head-to-head match: rosters, ratings, series result, draft and series logs, recap, (for rated games) the CPU level and rating change, and (head-to-head and group rows, `match_mode`) the mode the match or group was played in, for the profile's Best Teams. Group games' series are saved here too, one row per series per account (mode `group`, `group_match_id` → `group_matches` set null, `group_series` naming the series; unique per group, user and series): history only, so missions, win counts for unlocks, bot back pay, the weekly features and the activity feed leave `mode = 'group'` out. FK `user_id` → `profiles` (cascade) | Server: `/api/games` saves a player's CPU game (refused in a mode they haven't opened) and `/api/games/rewards` sets the rating columns; head-to-head and group engines save theirs | Everyone |
| `mode_week_entries` | Each try a player makes at a day of the Weekly Mode (`week` is the Thursday it starts, `day` the Eastern day), keyed by its one-time `token`: when it started and the game it became. Up to `MODE_WEEK_TRIES_PER_DAY` a day (before the week of 2026-12-31, only the first). FK `user_id` → `profiles` (cascade), `game_id` → `games` (set null) | Server (`/api/mode-week` opens it; `/api/games/rewards` links the game) | The player (own) |

- `games_match_mode_h2h`: `match_mode` is set only on head-to-head rows (`pvp_async`, `pvp_live`) and group rows (`group`). `games_group_rows`: a row has `group_series` exactly when its mode is `group`. Rows saved before 2026-12-11 were filled from their match by `changes/2026-12-11-2-games-match-mode.sql`; one with no match that fits stays null.
- `games_mode_valid` lists every mode a game can be saved under. A new mode must be added here and in a `changes/` script before it ships. It still allows `career` (Story Mode, whose `/career` page was removed 2026-12-04): old games keep that mode, but `/api/games` no longer saves new ones. `cinderella` and `survivor` (solo runs) were added 2026-12-06.
- `resigned`: a game against the CPU resigned during the draft (2026-12-11): saved as a loss with what was drafted, rated as a loss, paid no coins.
- Indexes: per player by date, by category, by mode; weekly challenge by week.
- `mode_week_entries`: one per try (weeks before 2026-12-31: one per player per day, the first try). A try that never saved a game has no `game_id` and isn't on the board.

### 03 Ratings

| Table | Purpose | Writes | Read |
|---|---|---|---|
| `ratings` | A player's rating per mode (`format` holds the mode id), with wins and losses. PK (`user_id`, `format`) | Server, through `bump_rating()` | Everyone |
| `cpu_ratings` | Each CPU level's rating per mode. PK (`mode`, `tier`). Starting values in `seed/` | Server, through `bump_cpu_rating()` | Everyone |
| `puzzle_ratings` | Each rated puzzle's rating (Perfect Team's, and the other daily puzzles' as `<format>:<day>`) and its solvers' wins, draws and losses. PK `puzzle_id` (`d~<day>` or `<pool>~<n>`). A row appears when the puzzle is first offered or played | Server (`src/server/perfectPuzzles.ts`), through `record_puzzle_attempt()` | Server only |
| `puzzle_attempts` | A player's rated attempt at a puzzle (the first only): picks, score, result, rating change. PK (`user_id`, `puzzle_id`); FK `user_id` → `profiles` (cascade) | Server, through `record_puzzle_attempt()` | Server only; Perfect Team's day board through `get_perfect_team_board()` |
| `puzzle_starts` | When a player first opened a day's puzzle (`'<format>:<day>'`), so the day boards break ties by how long a try took. PK (`user_id`, `puzzle_id`); FK `user_id` → `profiles` (cascade) | The player, through `start_puzzle()` (first opening only, today's Eastern day by the database clock) | Server only; the day boards read it through `puzzle_seconds()` |
| `higher_lower_runs` | Higher or Lower's finished runs: streak, seed, whether it was the day's run (one counted a player a day). FK `user_id` → `profiles` (cascade) | Server (`/api/higher-lower`, replaying the guesses) | Everyone (the best-streak board; the day board through `get_higher_lower_board()`) |
| `beat_number_results` | Power Golf: each player's one try at a day's puzzle (picks, cost, won, series, par). PK (`day`, `user_id`); FK `user_id` → `profiles` (cascade) | Server (`/api/beat-the-number`, replaying the picks) | Everyone, through `get_beat_number_board()` |
| `rescue_job_results` | Rescue Job: each player's one try at a day's rescue (their bids, won, series, team scores). PK (`day`, `user_id`); FK `user_id` → `profiles` (cascade) | Server (`/api/rescue-job`, replaying the bids) | Everyone, through `get_rescue_job_board()` |

### 04 Matches (head-to-head)

All written by the server (`src/server/matchServer.ts`, `/api/match`). Updates are version-checked: `.eq("version", n)`.

| Table | Purpose | Read |
|---|---|---|
| `matches` | A head-to-head game: code, mode, format, both players, draft state, series, turn, version, ready/bid/miss flags, deadlines, winner and rating changes. `winner_id` is set null if that account is deleted | Its two players, its invitee, and any signed-in player while a public one is `waiting` (a private one is joined by code or link through `peek_match`) |
| `match_secrets` | The match's seed (pool and dice) | Server |
| `match_secret_states` | Mystery: the real draft per version while `matches.state` shows a masked one. Inserting the next version is the lock | Server |
| `match_bids` | Each player's sealed bid per turn | The bidder |
| `match_hints` | Mystery: hints a player bought per turn | The player |

### 05 Groups

Drafts for 2–8 players (Playoff Run, The Cut, Sealed List: `mode`), with guests who play without an account. Written by the server (`src/server/groupServer.ts`, `src/server/groupOps.ts`, `/api/group`). In the member tables `user_id` is **text**: an account id or a guest id, so it has no foreign key.

| Table | Purpose | Read |
|---|---|---|
| `group_matches` | The group: code, mode (`playoff-run`, `gauntlet`, `sealed-list` and `read-the-room`: always sealed format, finished by a round robin; Read the Room's median bid wins, 3 GMs at least; `tag-team`: two teams, one player at a time, finished by one series), format, pace, size, host, state, results, The Cut's rounds, deadlines, `invited` (who's been invited and hasn't taken a seat, each maybe declined; server-written) | Members (via `is_group_member`), the host, anyone if public and `waiting`, anyone once `done` |
| `group_members` | Seats: name, submitted, bid turn, misses, CPU flag, place, rating change, and in Tag Team the seat's team (0 or 1) | Whoever can read the group (members, the host, public lobbies, finished games); guests through the server |
| `group_lists` | Sealed format: each player's bid list | The player |
| `group_round_bids` | Rounds format: each player's bid per turn (Tag Team: the CPU teammates' bids go in when the player comes up) | The player and, in Tag Team, their teammates (`is_group_teammate`) |
| `group_secrets` | The group's seed | Server |
| `group_gauntlet_runs` | The Cut: each player's current run | Server |
| `group_gauntlet_rounds` | The Cut: each finished round | Server |
| `guest_tokens` | Each guest's secret token (`x-guest-id` + `x-guest-token`) | Server |

### 06 Social

| Table | Purpose | Writes | Read |
|---|---|---|---|
| `friendships` | One row per pair (unique either way round): requester, addressee, status | Only the friend functions | The two players |
| `challenges` | "Beat my lineup": a saved draft, its pool and the maker's result (src/domain/pvp/lineupChallenge). `creator_id` is null for a guest's challenge. Creator deleted → challenge deleted | Server (`/api/challenges`, src/server/lineupChallenges.ts) | Everyone |
| `challenge_attempts` | Each try at a challenge: who (null `user_id` for a guest), the name and picture shown, the roster, the series and its strength. One per signed-in player per challenge (unique index), up to CHALLENGE_MAX_ATTEMPTS a challenge. Challenge deleted → its tries go; account deleted → `user_id` unset and the name "Deleted GM" | Server (`/api/challenges/[id]/attempts`) | Everyone |
| `chat_messages` | Chat inside one match or one group (exactly one parent). `display_name` is set from the sender's profile by `chat_name_from_profile()`. `team` (Tag Team) makes a message its team's only | Browser sends own, in a match or group they play in (or host); a team message only to their own team | Everyone, except a team message: that team's GMs only |
| `global_chat` | The site-wide chat. `user_name` is set from the sender's profile by `chat_name_from_profile()` | Browser sends own | Everyone |
| `referrals` | Who invited whom from an invite link (`?ref=<username>`): one row per new player, recorded within a week of signing up. Either player deleted → row deleted | Server (`/api/account/referral`; paid in `src/server/referrals.ts`) | Server |
| `in_app_notifications` | The bell menu: type, title, body, same-site link, read. `type` must be one of the 9 kinds `src/server/notify.ts` sends (`franchise`: a team in your league reached 100 power) | Server (`src/server/notify.ts`); marked read via `/api/notifications` | The player |

### 07 Economy

Server only (`src/server/rewards.ts`, `/api/games/rewards`, `/api/purchase`, crons). Balances and purchases live on `profiles`.

| Table | Purpose |
|---|---|
| `coin_awards` | Every coin award, once. PK (`user_id`, `source`, `ref`) stops the same award twice; the 10,000-a-day cap is summed by `day` |
| `email_sends` | One email of each kind per player per Eastern day |
| `achievement_progress` | Each GM's achievement running totals (`totals`, as `TotalsJson`) and the newest event replayed (`last_at`), so the bot pass replays only what's new; `back_paid` once unlocks from before achievements paid coins are paid for. Server only (`src/server/achievementsServer.ts`) |
| `achievement_unlocks` | Every achievement a GM has unlocked, permanently, with when (`unlocked_at`, the unlocking event's time). Written by the bot pass; the GM reads their own (the achievements page, `/api/purchase` checks Premium unlocks) |

### 08 Franchise of the Month

Server writes (`src/server/franchiseServer.ts`, `/api/franchise`); everyone reads.

| Table | Purpose |
|---|---|
| `franchise_teams` | One team per GM per month: roster, head coach (`coach`), spent, version, and when it first reached 100 power (`century_at`, Triple Digits) |
| `franchise_checkins` | Each day a GM opened the board (only the GM reads their own) |
| `franchise_lots` | Every lot ever on a month's board, each a player's season version (`season`) or a head coach (`coach`), never both; a unique index allows one open lot per slot, which stops two servers refilling the same slot |
| `franchise_results` | A finished month's standings and bracket |

### 09 Site

| Table | Purpose | Writes | Read |
|---|---|---|---|
| `daily_tournaments` | The weekly tournament. `date` holds a week string like `2026-W48`. **Unused:** no code reads or writes it since `/tournament` and `/api/tournament` were removed (2026-12-04); kept, not dropped, until the owner decides | Server (none now) | Everyone |
| `poll_votes` | Daily poll votes: one per account or browser id per day, final | Server (`/api/poll`) | Server |
| `funnel_events` | Anonymous visitor funnel | Server (`/api/track`) | Server (`/admin/funnel`) |
| `weekly_features` | The home page's weekly features: last week's featured GMs, teams and games (`src/domain/progression/weeklyFeatures`), one row per week keyed by its Monday, with each featured person's name, picture and nickname | Server (the bots job: `src/server/weeklyFeatures`) | Everyone (the home page) |

---

## 5. Functions

| Function | Does | Callable by |
|---|---|---|
| `handle_new_user()` | Signup trigger: creates the profile | Trigger only |
| `chat_name_from_profile()` | Chat triggers: a message carries its sender's GM name, not the browser's | Trigger only |
| `get_profile_by_username(uname)` | Public profile lookup | Everyone |
| `get_my_profile()` | The caller's own whole profile row (coins, purchases, streak, email setting) | Signed-in players |
| `get_leaderboard(min_games, limit)` | Net wins vs the CPU (capped at 100 rows) | Everyone |
| `get_challenge_leaderboard(week, limit)` | Best weekly-challenge run per player (capped at 200), with the final team score (chemistry in) | Everyone |
| `get_mode_week_leaderboard(week, limit)` | A Mode of the Week's board: each player's best day (capped at 200), by wins, then series margin (a one-game mode's points margin, shown as its score), then final team score, with days played | Everyone |
| `get_mode_week_day_leaderboard(day, limit)` | A Weekly Mode day's board (weeks from 2026-12-31 pay each day): each player's ranked try that day (capped at 200), ranked like the week's board | Everyone |
| `get_beat_number_board(day, limit)` | A day's Power Golf tries: winners by least spent, then the losses; ties by how long the try took (`seconds`), then who was first (capped at 200) | Everyone |
| `get_rescue_job_board(day, limit)` | A day's Rescue Job tries: wins first, then by team score; ties by time taken, then who was first (capped at 200) | Everyone |
| `get_higher_lower_board(day, limit)` | A day's Higher or Lower runs (each player's first): longest streak, then time taken, then who was first (capped at 200) | Everyone |
| `get_perfect_team_board(day, limit)` | A day's Perfect Team first tries (`d~<day>`): best team score, then time taken, then who was first (capped at 200) | Everyone |
| `get_my_puzzle_day(day)` | The caller's own results at a day's four puzzles (one row a puzzle played), so "done today" follows the account across devices | Signed-in players |
| `start_puzzle(format)` | The caller opened today's puzzle of a daily format: keeps the first opening in `puzzle_starts` and returns it (the puzzle page's clock counts from it) | Signed-in players |
| `puzzle_seconds(user, puzzle, done)` | Seconds from the player's first opening of a puzzle to `done`; null without one (used by the day boards) | Internal (the boards) |
| `get_player_title_stats(user_id)` | Stats behind a GM title | Server |
| `bump_rating(user, format, change, won)` | Change a player's rating in one statement | Server |
| `bump_cpu_rating(mode, tier, change, won)` | Change a CPU level's rating in one statement | Server |
| `record_puzzle_attempt(user, puzzle, picks, score, result, rating_before, change, puzzle_start, puzzle_before, puzzle_change)` | Record a player's first attempt at a Perfect Team puzzle and move their `perfect-team` rating and the puzzle's, together; false if they already have one | Server |
| `record_rated_puzzle(format, user, puzzle, picks, score, result, rating_before, change, puzzle_start, puzzle_before, puzzle_change)` | The same for the other daily puzzles (Power Golf, Starting Five Grid, Connections, Higher or Lower; ids `<format>:<day>`), moving the player's rating in `format` | Server |
| `peek_match(id)`, `peek_group(id)` | A waiting match or group, for the join screen | Everyone |
| `find_by_code(code)` | Join code → waiting group or match | Everyone |
| `is_group_member(match)` | Is the caller seated in this group? (used by policies) | Everyone (answers for the caller) |
| `is_group_team_member(match, team)` | Is the caller on this team in this Tag Team group? (team chat policies) | Everyone (answers for the caller) |
| `is_group_teammate(match, user)` | Is this user on the caller's team in this Tag Team group? (teammates read each other's round bids) | Everyone (answers for the caller) |
| `send_friend_request`, `accept_friend_request`, `decline_friend_request`, `remove_friend` | Friendship changes, checked against the caller | Signed-in |
| `get_friends(for_user)` | The caller's friends and requests (`for_user` is ignored) | Signed-in |
| `award_coins_server(uid, amount)` | Add coins to a balance (refuses a negative amount) | Server |
| `update_daily_streak(user_id)` | Count today (Eastern) toward the streak | Server |

No scheduled jobs: the AI GMs run from GitHub Actions (`.github/workflows/bots.yml`), not from a database job calling the site. Production's old `bot-tick` job is removed by `changes/2026-12-06-1-bots-off-the-site.sql`.

`rls_auto_enable()` also exists in production: a Supabase-managed event trigger that turns RLS on for new tables. It isn't ours; `schema/` doesn't create it.

## 6. Realtime

Changes to these tables are pushed to browsers (each row still filtered by its select policy): `matches`, `group_matches`, `group_members`, `chat_messages`, `global_chat`, `franchise_lots`.

## 7. Known gaps

Tracked in [docs/standards/violations.md](../docs/standards/violations.md); listed here so nobody mistakes them for intent.

- **`games` results come from the browser:** the server saves them (`/api/games`) and checks their shape and mode, but not that the draft and series really happened, so a player can post a fake result (coins are decided on the server and capped). Phase 5.1.
- **`daily_tournaments.winner_id` is a uuid but a CPU can win** with an id like `cpu-3`, so saving a CPU win fails. Moot while the table is unused (`/tournament` was removed 2026-12-04); fix if tournaments ever come back.
- **`in_app_notifications_type_valid`** is `not valid` in production: checked for new rows only.

## 8. Checking for drift

Run `tools/schema-audit.sql` and `tools/definitions.sql` in the SQL Editor and compare with this document and `schema/`. Run them on dev and prod to compare the two. If production differs, write a `changes/` script; never edit production by hand without one.
