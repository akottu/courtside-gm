# src/components/home/: the home page

Everything on `/`: the Play row, today's challenges (Daily draft, Weekly challenge, Daily Mode, the Franchise) in one card shell, the puzzles, the poll, the trailer and last week's features. The page is cached and may have been built earlier, so cards that work out "today" take it from `useHomeNow` (`HomeSeed.tsx`). Follows `src/components/CLAUDE.md`.

| File | Holds |
|---|---|
| `HomePage.tsx` | The home page: what's waiting on you first, the Play row, the challenges and missions, then the trailer and features |
| `HomeSeed.tsx` | The server-built page's data for the cards (`useHomeSeed`) and the "now" they use until the browser takes over (`useHomeNow`) |
| `FirstVisitGate.tsx` | Sends a first-time guest into their first draft before the home page loads |
| `PlayCard.tsx` | The Play row: repeat your last game, or New game |
| `YourMoveCard.tsx` | Games waiting on you (`useYourMoves` counts them for the badges) |
| `ChallengeCard.tsx` | The shell every challenge card shares: heading, a line about your standing, a main button and side buttons |
| `ChallengeHeading.tsx` | A challenge card's label, countdown and title |
| `challengeTones.ts` | The challenge cards' colours, one tone each |
| `eventSymbols.ts` | The daily, weekly and monthly events' symbols |
| `EventInfo.tsx` | The small "i" on a card: how the event works and what it pays |
| `standingsPartners.ts` | Which card's standings open with which, two to a row |
| `FranchiseCard.tsx` | The Franchise's card: the month, your rank, the way in, your team |
| `FranchiseMyTeam.tsx` | That card's "Your team": the starting five on their court |
| `TodaysPuzzles.tsx` | Today's puzzles, one tile each, marked once played |
| `DailyPoll.tsx` | The daily poll: tap the mode you like better, then see the split |
| `TrailerSlot.tsx` | The newest mode trailer in YouTube's own player, loaded as it scrolls near |
| `WeeklyFeatures.tsx` | Last week's featured GMs, teams and games |
| `FeatureRotator.tsx` | One features card, rotating through its picks |
| `modeInfo.ts` | A name, icon and colour for every mode a game can be in; repeats what `domain/modes/catalog.ts` knows (one source of truth: refactor phase 2) |
