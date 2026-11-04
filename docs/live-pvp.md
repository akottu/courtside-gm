# Live head-to-head: what's left

Async PvP already does the hard parts: secret bids stored server-side, rounds
resolved on the server with version-checked writes, Supabase Realtime pushing
each move to both players, Elo, and per-player game rows. A live match is the
same engine with a clock on top. Remaining work:

1. **Lobby and presence.** A Supabase Realtime presence channel per match so
   each side sees whether the other is on the page. Optional quick-match queue
   (pair the two oldest waiting players in a game type).
2. **Per-round shot clock.** Store `round_deadline` on the match when a round
   opens (e.g. 20s to bid, 10s to place). The client shows a countdown; when it
   expires, either client calls a `timeout` op and the server, after checking
   the deadline really passed, records an automatic pass (bidding) or the
   least-penalty slot (placing) for whoever didn't act, then resolves as usual.
   The server must be the judge of the deadline, never the client's clock.
3. **Reconnects.** Nothing extra for state: it lives in the match row, so a
   refresh reloads it. Show "reconnecting" while the Realtime channel is down,
   and skip the shot clock if presence shows the opponent dropped (fall back to
   async rules for that match, or forfeit after a grace period).
4. **Mode tag.** Set `mode = 'pvp_live'` on the game rows; ratings can stay
   shared with async or split later.
