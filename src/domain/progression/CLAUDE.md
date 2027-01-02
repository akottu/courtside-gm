# src/domain/progression/: everything a player earns and wears

The rules behind coins, unlocks, achievements, missions, the daily and weekly features, the boards that pay, and the cosmetics in the locker (jerseys, courts, banners, rings, name colours). The server decides what's paid and owned (`src/server/rewards.ts` and friends); these files say how much and by what rule. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`).

## Coins, unlocks and the shop

| File | Holds |
|---|---|
| `coins.ts` | `COINS` (what each thing pays), prize tables for the daily, weekly and Daily Mode boards and group games, pool prices (`POOL_COST`) and a game's coins |
| `poolUnlocks.ts` | Each pool's unlock condition (wins, or a win with certain players), its display info and price |
| `modeUnlocks.ts` | How modes open one from another (games in the mode before, then coins), and a player's status in each |
| `openPools.ts` | Pools anyone may play that day without owning them (the daily draft's, the week's challenge, the Daily Mode's) |
| `shop.ts` | The Shop: where every pool and mode stands for a player, what they can afford, the tabs |
| `referrals.ts` | A player's invite link and its copy |

## Achievements and missions

| File | Holds |
|---|---|
| `achievements.ts` | Every achievement (`ACHIEVEMENTS`), how each is checked from a game, progress totals, and which to toast on a device |
| `achievementTiers.ts` | Each achievement's tier and the coins it pays once (tiers in `src/content/achievementTiers.json`), and the back pay plan |
| `missions.ts` | Daily, weekly and monthly missions: the seeded draw, progress from games, and the Eastern day/week/month helpers (`currentDay`, `dayStartUtc`…) |
| `missionGoals.ts` | What a mission asks for: pool groups, mode sets, and where its button goes |

## Daily, weekly and boards

| File | Holds |
|---|---|
| `dailyThemes.ts` | The Daily Draft's theme for each Eastern day |
| `dailyPoll.ts` | The home page's daily poll: the day's two modes and how the bots' votes arrive |
| `weeklyChallenge.ts` | The weekly challenge: its seed, the current and previous week, time left |
| `modeOfTheWeek.ts` | The Daily Mode (once the Weekly Mode): each day's mode, opponent level and pool, and the old weekly rotation |
| `boardLevels.ts` | The CPU level each day's and week's board plays, the same for everyone |
| `boardSlots.ts` | The rows a short standings board shows (the top, a gap, and "you") |
| `modeBoards.ts` | The two boards not ranked by rating first: Gauntlet (best streak) and Playoff Run (titles) |
| `ratingPay.ts` | The hourly pay for the top five on each mode's board |
| `weeklyFeatures.ts` | The home page's weekly features: last week's standout GMs, teams and games by category |
| `weekGame.ts` | One saved game as the weekly features read it |
| `bestLineups.ts` | A profile's best lineups and Franchise months: seats, court spots and result lines |
| `rankShare.ts` | The text for sharing a place on a board |
| `parseGmTitle.ts` | Reading the AI's GM title (1 to 4 words) and its reason from the answer |

## Cosmetics (the locker)

| File | Holds |
|---|---|
| `cosmetics.ts` | A profile's style (what's worn in each slot): reading and building it, the courts behind each side of a game |
| `cosmeticTiers.ts` | Tiers I to V (and Premium), slots, prices per tier, and which tier of an item a player owns |
| `lockerSlots.ts` | The locker's slots and grids, item categories and prices, and what's worn |
| `premiumCosmetics.ts` | The Premium shelf |
| `practiceKits.ts` | The eight free practice kits every account starts with |
| `colorFamilies.ts` | The colour families names, rings and banners are grouped by |
| `nameColors.ts` | GM name colours: solids, team colours, Premium, and how a name is drawn |
| `ringStyles.ts` | Avatar rings and how each is drawn at each tier |
| `bannerStyles.ts` | Profile banners and how each is drawn at each tier |
| `courtStyles.ts` | Every court (`COURTS`) and its look at each tier |
| `courtPaint.ts` | Drawing a court: floor CSS, the lines' geometry, ink that reads on it |
| `effects.ts` | How much courts and banners move (Full, Moments, Off), kept per browser |
| `franchises.ts` | The teams a locker's team looks come from, current and retro |
| `jerseyKits.ts` | Locker jerseys: kinds (colours, teams, Premium), patterns, and a player's or an item's kit |
| `jerseyFonts.ts` | The lettering fonts on jerseys and which era wore which |
| `jerseyText.ts` | A jersey's lettering as data: the number and the arched word |
| `allStarJerseys.ts` | The All-Star jerseys by conference and season |
| `legendKits.ts` | Legends' real jerseys by era (joins the East and West lists) |
| `legendKitsEast.ts`, `legendKitsWest.ts` | Legends' real jerseys, Eastern and Western teams |
| `legendKitTools.ts` | Shorthands the legend kit lists are written with |
