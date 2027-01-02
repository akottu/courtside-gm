# src/domain/draft/: the draft engine

The one bidding engine every mode runs (Standard, the alternative modes, head-to-head and group drafts), and the rules around a roster: slots, position penalties, chemistry, the best lineup. Pure, like all of `domain/` (see `src/domain/CLAUDE.md`).

| File | Holds |
|---|---|
| `draft.ts` | The draft itself: its state (`DraftState`), creating one, bids, passes, reveals, awarding a player, the CPU's turn, and the finished rosters |
| `draftRules.ts` | Each family of roster rules (`getDraftRules`): how many slots, their names, what playing out of position costs, how a finished roster is rearranged into its best lineup |
| `positionPenalty.ts` | How far a player is from a slot's position, the rating he loses there, and the seating with the least total penalty (`optimalAssignment`) |
| `chemistry.ts` | Chemistry bonuses: teammates, countrymen, a coach's old players; off in a pool that's nearly one franchise |
| `adjustments.ts` | A player's adjustments as a row shows them: one net number and the list it adds up from (out of position, chemistry, a mode's own such as Franchise's coach) |
| `seatTag.ts` | The small tag on a roster seat (a mode's own, a coin flip, a free player) |
| `firstDraft.ts` | A new visitor's first draft: whether the home page starts one, its pool and CPU, and the browser keys that remember it happened |
