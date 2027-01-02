# src/components/draft/: the draft screen

The draft every mode plays on (`DraftBoard`), its bid pad and rosters, the pieces each alternative mode adds to it, and the results screen the modes share (`ModeResults`). One draft screen for every mode, so they share one look and one set of animations (react-standards §11). Follows `src/components/CLAUDE.md`.

## The board and its parts

| File | Holds |
|---|---|
| `DraftBoard.tsx` | The draft screen: the sticky header, your roster, the player up with the bid pad, the other roster; `RevealPanel` and `FreeAwardPanel` for the bid reveal and free transfers |
| `DraftBudgetBar.tsx` | The draft's sticky header: progress, the pool, each side's money |
| `BidInput.tsx` | The bid pad |
| `PlayerCard.tsx` | A player as a card or a row, in his tier's metal |
| `Accolades.tsx` | A player's honours on a card |
| `RosterSlot.tsx` | One roster spot in the draft: the player in it, or the open spot |
| `RosterTabs.tsx` | The tabs between rosters (on a phone, or always on the board), each with its money, spots and power |
| `rosterStats.ts` | A roster tab's numbers |
| `CoinFlipAnimation.tsx` | The coin flip when bids tie |
| `DraftHistory.tsx` | Every sale so far, in a dropdown: who bid what and who got him |
| `DraftTutorial.tsx` | The how-to-play popup for a draft |
| `FirstDraftCoach.tsx` | A guest's first draft: one line of coaching above the board instead of the popup |
| `ChemistryOffNote.tsx` | Says chemistry is off in a one-team legends pool |
| `PoolPlayersSheet.tsx` | Every player in the pool, and who's taken whom |
| `NoteChip.tsx` | A short chip after a player's name (a weight, a mode's note) |
| `NewGamePerUrl.tsx` | Starts the game over when the page's URL changes ("Run it back") |

## The lineup on the court (every results screen, live and history)

| File | Holds |
|---|---|
| `SeatCourt.tsx` | A lineup standing on its court, the starters at their spots, the rest on the bench |
| `SeatCard.tsx` | One seat as a card: position, price, jersey, name, the rating bar with the mode's tag and the net adjustment |
| `SeatCardZoom.tsx` | A seat card blown up as a trading card |
| `SeatTagMark.tsx` | The mark for a seat's tag, with its tip |
| `BenchGrid.tsx` | The bench as cards, four to a row (Full GM's and the Franchise's 6th to 13th) |
| `matchModePanels.tsx` | `MATCH_MODE_PANELS`: the panels a rated mode adds to the head-to-head match screen, by where they go (Full GM's rules and front office, Open Book's players to come, Luxury Tax's meter) |
| `FinalLineups.tsx` | A game's final lineups, one side at a time |
| `FinalLineupsSection.tsx` | The results screen's "Final lineups" section: its heading around the lineups |
| `gmImpactNote.ts`, `oneManNote.ts`, `marketNote.ts` | A seat's note in Full GM (its weight), One-Man Show (×2 or ×0.5) and Stock Market (how he's moved) |

## Results

| File | Holds |
|---|---|
| `ModeResults.tsx` | The alternative modes' results screen, laid out like Standard's; `ResultActions`, `ResultButton` |
| `DraftHighlights.tsx` | Biggest Steal, MVP and Biggest Spend, on every results screen |
| `BoxScore.tsx` | One game's box score |

## What each mode adds

| File | Mode |
|---|---|
| `BiddingWarPanel.tsx` | Bidding War's open auction in place of the bid pad |
| `FallingMatchClock.tsx` | Falling Price head-to-head: the price on the server's clock and the Grab button |
| `CutChoosePanel.tsx` | You Cut, I Choose: splitting the board and choosing a team |
| `SnakePicker.tsx` | Snake Draft's picks |
| `PickAuctionBoard.tsx` | Pick Auction's board and where the round stands |
| `NominationPicker.tsx` | Nomination: the players you can put up |
| `SealedListForm.tsx` | A sealed list: a bid or pass on every player, in order |
| `UpNext.tsx` | Open Book: every player still to come, in order |
| `MysteryCard.tsx` | Mystery: the hidden player up, and the hint shop (`HintShop`) |
| `GiveTakeBoard.tsx`, `GiveTakePairCard.tsx` | Give and Take: the pairs so far, and the pair up |
| `LockerRoomPanel.tsx` | Locker Room: what the player up would do for each side's bonuses |
| `LuxuryTaxMeter.tsx` | Luxury Tax: spending against the caps and the tax so far |
| `MarketMoves.tsx`, `MarketQuote.tsx`, `MarketTicker.tsx`, `Sparkline.tsx` | Stock Market: the board's moves, the quote for the player up, the ticker, a rating's line |
| `MulliganOfferPanel.tsx`, `MulliganRedoNote.tsx`, `MulliganStatus.tsx` | Mulligan: the choice to call it, the note over the player back up, each side's mulligans left |
| `StealOfferPanel.tsx`, `StealStatus.tsx` | Steal: the choice to steal, each side's steals left |
| `TagPicker.tsx`, `TagStatus.tsx` | Franchise Tag: tagging a player in secret, and the tags |
| `FullGmPanels.tsx` | Full GM: the rules and facilities above the board, and the front office |
| `ModeRuleNote.tsx` | Downhill head-to-head: the cap on your next bid |
| `CinderellaBracket.tsx` | Cinderella's 64-team bracket |
