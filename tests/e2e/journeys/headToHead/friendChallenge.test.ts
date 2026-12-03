/**
 * Journey: challenging a friend to a round-by-round match. The host sets up a
 * Standard game for "Anyone with the link" on /play/friends; the friend, signed
 * in in their own browser, opens /match/<id> and joins; both bid through the
 * real draft screen until the draft ends; both see the series result (one's
 * win is the other's loss, same score) and their rating change, as stored.
 *
 * The waiting room, invite and not-found screens on their own:
 * tests/e2e/journeys/pages/headToHead.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import {
  createFriendMatch,
  gamesOf,
  matchWhen,
  newGm,
  playMatchSide,
  ratingChangeShown,
  ratingRow,
  storedMatch,
} from "../../../helpers/playMatch";
import { ELO_START } from "@/domain/pvp/pvp";

const browser = useBrowser();

test("two friends play a round-by-round match to the end: both see the same result, and the match and both ratings are stored", async () => {
  // Starting state: a host's match, waiting, and a friend with the link.
  const host = await newGm(browser());
  const friend = await newGm(browser());
  const id = await createFriendMatch(host, "Round by round");
  await friend.jp.page.goto(appUrl(`/match/${id}`));
  await friend.jp.page.getByRole("heading", { level: 1, name: `${host.name} challenged you` }).waitFor();

  // Action: the friend joins, and both play the draft out on their own screens.
  await friend.jp.page.getByRole("button", { name: "Join the draft" }).click();
  const [h, f] = await Promise.all([playMatchSide(host, "bid", "host"), playMatchSide(friend, "pass", "friend")]);

  // Ending state on screen: one won, the other lost, by the same score.
  assert.ok(h.bids + f.bids > 0, "nobody bid");
  assert.notEqual(h.won, f.won, `host saw "${h.headline}", friend saw "${f.headline}"`);
  assert.equal(h.score, f.score, `host saw "${h.headline}", friend saw "${f.headline}"`);
  const winner = h.won ? host : friend;
  const loser = h.won ? friend : host;

  // Ending state stored: the match is done with that winner and series, and both ratings moved.
  const m = await matchWhen(id, (r) => r.host_rating_after !== null && r.guest_rating_after !== null, "rated");
  assert.equal(m.status, "done");
  assert.equal(m.guest_id, friend.id);
  assert.equal(m.winner_id, winner.id);
  assert.ok(m.series, "no series stored");
  const stored = `${Math.max(m.series.userWins, m.series.cpuWins)}-${Math.min(m.series.userWins, m.series.cpuWins)}`;
  assert.equal(stored, h.score, "the stored series isn't the one shown");
  assert.equal(m.series.winner === "user", h.won, "the stored series winner isn't the one shown");
  const winnerChange = winner === host ? m.host_rating_change! : m.guest_rating_change!;
  const loserChange = winner === host ? m.guest_rating_change! : m.host_rating_change!;
  assert.ok(winnerChange > 0, `the winner's rating change is ${winnerChange}`);
  assert.ok(loserChange < 0, `the loser's rating change is ${loserChange}`);
  assert.deepEqual(await ratingRow(winner.id, "standard"), { rating: ELO_START + winnerChange, wins: 1, losses: 0 });
  assert.deepEqual(await ratingRow(loser.id, "standard"), { rating: ELO_START + loserChange, wins: 0, losses: 1 });
  // Each player's own history has the game, won or lost as shown.
  for (const [p, won] of [
    [winner, true],
    [loser, false],
  ] as const) {
    const games = await gamesOf(p.id);
    assert.equal(games.length, 1, `${p === host ? "host" : "friend"} has ${games.length} games`);
    assert.equal(games[0].user_won, won);
    assert.equal(games[0].series_result, h.score);
  }
  // And each screen shows that player's own rating change.
  assert.equal(await ratingChangeShown(winner, "Standard"), winnerChange);
  assert.equal(await ratingChangeShown(loser, "Standard"), loserChange);
  assertNoPageErrors(host.jp, "host at the result");
  assertNoPageErrors(friend.jp, "friend at the result");
  await host.jp.context.close();
  await friend.jp.context.close();
});

test("a third player who had the invite open can't join once a friend has: refused, shown no match, and the friend keeps the seat", async () => {
  // Starting state: a waiting match whose link a third player has open, then a friend joins first.
  const host = await newGm(browser());
  const friend = await newGm(browser());
  const late = await newGm(browser());
  const id = await createFriendMatch(host, "Round by round");
  await late.jp.page.goto(appUrl(`/match/${id}`));
  await late.jp.page.getByRole("button", { name: "Join the draft" }).waitFor();
  await friend.jp.page.goto(appUrl(`/match/${id}`));
  await friend.jp.page.getByRole("button", { name: "Join the draft" }).click();
  await friend.jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).waitFor();

  // Action: the third player clicks Join on the screen they still have.
  const answer = late.jp.page.waitForResponse((r) => r.url().endsWith("/api/match") && r.request().method() === "POST");
  await late.jp.page.getByRole("button", { name: "Join the draft" }).click();

  // Ending state: refused, the page no longer offers the match, and the seat is the friend's.
  const res = await answer;
  assert.equal(res.status(), 400);
  assert.deepEqual(await res.json(), { error: "This match has already started." });
  await late.jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
  const m = await storedMatch(id);
  assert.equal(m.status, "active");
  assert.equal(m.guest_id, friend.id);
  assertNoPageErrors(late.jp, "third player refused");
  for (const p of [host, friend, late]) await p.jp.context.close();
});

test("the host who enters their own match's join code gets the waiting room, not a seat: no Join offered, nobody joined", async () => {
  // Starting state: the host's waiting match and its join code.
  const host = await newGm(browser());
  const id = await createFriendMatch(host, "Round by round");
  const code = (await host.jp.page.getByText(/^or join code/).innerText()).replace(/^or join code\s*/, "").trim();
  assert.match(code, /^[A-Z0-9]{6}$/);

  // Action: they type it into "Have a join code?" on /play/friends.
  await host.jp.page.goto(appUrl("/play/friends"));
  await host.jp.page.getByRole("textbox", { name: "Join code" }).fill(code);
  await host.jp.page.getByRole("button", { name: "Join", exact: true }).click();

  // Ending state: their own waiting room, no way to take the other seat, still nobody in it.
  await host.jp.page.waitForURL(appUrl(`/match/${id}`));
  await host.jp.page.getByRole("heading", { level: 1, name: "Waiting for an opponent" }).waitFor();
  assert.equal(await host.jp.page.getByRole("button", { name: "Join the draft" }).count(), 0);
  const m = await storedMatch(id);
  assert.equal(m.status, "waiting");
  assert.equal(m.guest_id, null);
  assertNoPageErrors(host.jp, "host's own code");
  await host.jp.context.close();
});

test("a friend who opens a broken invite link (cut short) is told the match isn't found, and the match stays open", async () => {
  // Starting state: a waiting match.
  const host = await newGm(browser());
  const friend = await newGm(browser());
  const id = await createFriendMatch(host, "Round by round");

  // Action: the friend opens the link missing its last character.
  await friend.jp.page.goto(appUrl(`/match/${id.slice(0, -1)}`));

  // Ending state: not found, no Join, and the real match still waits for an opponent.
  await friend.jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
  assert.equal(await friend.jp.page.getByRole("button", { name: "Join the draft" }).count(), 0);
  const m = await storedMatch(id);
  assert.equal(m.status, "waiting");
  assert.equal(m.guest_id, null);
  assertNoPageErrors(friend.jp, "broken link");
  await host.jp.context.close();
  await friend.jp.context.close();
});

test(
  "a broken invite link explains the match may be cancelled or between others, not the database's error",
  { todo: "violations.md: a malformed /match or /group link shows the database's error" },
  async () => {
    const host = await newGm(browser());
    const friend = await newGm(browser());
    const id = await createFriendMatch(host, "Round by round");
    try {
      // Action: the link missing its last character.
      await friend.jp.page.goto(appUrl(`/match/${id.slice(0, -1)}`));

      // Ending state: the usual explanation, and nothing from the database.
      await friend.jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
      const text = await friend.jp.page.locator("main").innerText();
      assert.doesNotMatch(text, /invalid input syntax|uuid/i);
      assert.match(text, /It may have been cancelled, or it's between two other players\./);
    } finally {
      await host.jp.context.close();
      await friend.jp.context.close();
    }
  },
);
