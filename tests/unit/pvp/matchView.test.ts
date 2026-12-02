// Each player's view of a head-to-head match (viewFor, src/domain/pvp/pvp.ts):
// the host plays the stored "user" side, so the guest's view is flipped.
import assert from "node:assert/strict";
import { test } from "node:test";
import { viewFor } from "@/domain/pvp/pvp";
import { activeMatch, aggressive, GUEST, HOST, newMatch, playMatch, thrifty } from "../../helpers/pvp";

test("the guest sees their own team, budget and result as 'you', and the host as the opponent", () => {
  const m = { ...playMatch(activeMatch("view-guest", "modern-day"), aggressive, thrifty), guest_rating_change: -7 };

  const guest = viewFor(m, GUEST);

  assert.equal(guest.side, "cpu");
  assert.deepEqual(
    guest.state!.userRoster.map((e) => e!.player.id),
    m.state!.cpuRoster.map((e) => e!.player.id),
  );
  assert.equal(guest.state!.userBudget, m.state!.cpuBudget);
  assert.equal(guest.series!.winner === "user", m.series!.winner === "cpu");
  assert.deepEqual(
    guest.series!.games.map((g) => g.userScore),
    m.series!.games.map((g) => g.cpuScore),
  );
  assert.deepEqual(
    guest.series!.games.map((g) => g.userHomeCourt),
    m.series!.games.map((g) => !g.userHomeCourt),
    "home court flips with the seat",
  );
  assert.equal(guest.opponentName, "Anish");
  assert.equal(guest.myRatingChange, -7);
});

test("the host sees the match as stored", () => {
  const m = { ...playMatch(activeMatch("view-host", "modern-day"), aggressive, thrifty), host_bid_in: true };

  const host = viewFor(m, HOST);

  assert.equal(host.side, "user");
  assert.deepEqual(host.state, m.state);
  assert.deepEqual(host.series, m.series);
  assert.equal(host.opponentName, "Sam");
  assert.deepEqual([host.myBidIn, host.opponentBidIn], [true, false]);
});

test("before anyone joins, the host's view has no draft, no series and an unnamed opponent", () => {
  const host = viewFor(newMatch("view-waiting"), HOST);

  assert.deepEqual([host.state, host.series, host.opponentName], [null, null, "Opponent"]);
});

test("someone who isn't in the match gets no side", () => {
  assert.equal(viewFor(activeMatch("view-stranger"), "stranger").side, null);
});
