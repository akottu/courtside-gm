# src/components/group/: group games

The screens of a group game (2 to 8 GMs): the round-by-round draft, Tag Team's teams, the Gauntlet, the lobby's invites, and the finishes (bracket, round robin, a series). The group page (`app/group/[id]`) puts them together; the server runs the game (`server/groupOps.ts`). Follows `src/components/CLAUDE.md`.

## The round-by-round draft

| File | Holds |
|---|---|
| `GroupRounds.tsx` | A round-by-round group draft in progress, laid out like every draft |
| `GroupTopBar.tsx` | The bar across its top: your money, the game, the money you're up against |
| `RoundsHeader.tsx` | The strip over it: how this game is played and how far through the pool it is |
| `GroupBidArea.tsx` | The middle: the player up, the clock and your bid |
| `GroupFieldPanel.tsx` | The other GMs: money, roster, who they've got, whether they've bid |
| `RoundReveal.tsx` | The player just settled, with every bid |
| `BidLadder.tsx` | Every bid on one player as a ladder, the winner marked (the middle one in Read the Room) |
| `GroupDraftHistory.tsx` | Every player settled so far, latest first |
| `GroupInfoButtons.tsx` | A group game's Rules and Pool buttons, where every game has them |

## Tag Team

| File | Holds |
|---|---|
| `TagTeamLobby.tsx` | The two teams and each GM's share of the money; moving between teams, adding CPUs |
| `TeamBidPanel.tsx` | What your team has put in on the player up |
| `TeamBidBars.tsx` | Each team's bid on a player, split into what each GM put in |
| `TeamRosterPanel.tsx` | One side: its GMs, their money, the roster they share |
| `TagTeamResults.tsx` | The result as a 1v1's: your team against theirs and the one series |
| `TagVsCpusButton.tsx` | Starts Tag Team with a CPU partner against two CPU GMs |

## Other formats and the finish

| File | Holds |
|---|---|
| `GroupGauntlet.tsx` | Group Gauntlet: the elimination format (and the old ladder for groups started before it) |
| `GroupGauntletLegacy.tsx` | The old Gauntlet ladder once started: standings, your next round, the round |
| `RoundStrip.tsx` | A GM's power round by round (The Cut) |
| `SealedVsCpusButton.tsx` | Starts a Sealed List or Read the Room against seven CPU GMs |
| `GroupModeIntro.tsx` | The group modes' pages (Sealed List, Read the Room, Tag Team): header, numbered steps, a way to play, the friends link |
| `GroupInvites.tsx` | A waiting group's invites: who it's waiting on, and Accept or Decline |
| `VisualBracket.tsx` | A group's playoff bracket (Playoff Run) |
| `RoundRobinTable.tsx` | Sealed List's round robin: the standings and every series |
| `GroupSeriesView.tsx` | One series of a group game as a results screen shows it |
