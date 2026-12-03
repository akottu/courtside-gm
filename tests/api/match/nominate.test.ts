/**
 * Action: in a Nomination match, the player whose turn it is puts a player up
 * for bid and bids on them, in one move (POST /api/match,
 * { op: "nominate", id, playerId, passed, amount }). The draft moves to
 * bidding on that player, the bid is stored sealed, and the opponent is told
 * it's their turn. Runs against the local Supabase stack: real sign-in, real
 * database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  bidsOf,
  bumpMatch,
  matchRequest,
  noSuchMatch,
  notificationsOf,
  opponentNamed,
  storedMatch,
  versionCheckedWrite,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const nominate = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "nominate", ...body }, player));

/**
 * Starting state: a Nomination match between two signed-in players at its
 * first nomination. The seed decides who nominates first: `nominator` is that
 * player, `other` the one waiting.
 */
async function atFirstNomination(over: Partial<MatchRow> = {}) {
  const host = await newSignedInPlayer();
  const guest = await newSignedInPlayer();
  const match = await activeMatch(host.id, guest.id, { mode: "nomination", ...over });
  const hostFirst = match.state!.nomination!.next === "user";
  const [nominator, other] = hostFirst ? [host, guest] : [guest, host];
  const name = hostFirst ? match.host_name : match.guest_name;
  const budget = hostFirst ? match.state!.userBudget : match.state!.cpuBudget;
  return { match, nominator, other, name, hostFirst, budget, player: match.state!.queue[3] };
}

/** The parts of a match a nomination changes. */
const draft = (m: MatchRow) => ({
  phase: m.state?.phase,
  up: m.state?.currentPlayer?.id ?? null,
  bidsIn: [m.host_bid_in, m.guest_bid_in],
  version: m.version,
});

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "nominate" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the nominator puts a player up with a bid: bidding opens on them, the bid is stored and the opponent is told", async () => {
    const { match, nominator, other, name, hostFirst, player } = await atFirstNomination();
    const res = await nominate({ id: match.id, playerId: player.id, passed: false, amount: 4 }, nominator);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(draft(await storedMatch(match.id)), {
      phase: "bidding",
      up: player.id,
      bidsIn: [hostFirst, !hostFirst],
      version: 3,
    });
    assert.deepEqual(await bidsOf(match.id), [{ turn: 0, user_id: nominator.id, passed: false, amount: 4 }]);
    assert.deepEqual(await notificationsOf(other.id), [
      { type: "your_turn", title: `${name} nominated a player`, link: `/match/${match.id}` },
    ]);
  });

  test("a nominator can put a player up and pass on them: the pass is stored for $0", async () => {
    const { match, nominator, player } = await atFirstNomination();
    assert.equal(
      (await nominate({ id: match.id, playerId: player.id, passed: true, amount: 9 }, nominator)).status,
      200,
    );
    assert.equal((await storedMatch(match.id)).state!.currentPlayer?.id, player.id);
    assert.deepEqual(await bidsOf(match.id), [{ turn: 0, user_id: nominator.id, passed: true, amount: 0 }]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("the player who isn't up to nominate is refused (400): nothing is nominated or stored", async () => {
    const { match, other, player } = await atFirstNomination();
    assert.deepEqual(
      await errorOf(await nominate({ id: match.id, playerId: player.id, passed: false, amount: 2 }, other)),
      {
        status: 400,
        error: "It's the other GM's turn to nominate.",
      },
    );
    assert.deepEqual(draft(await storedMatch(match.id)), draft(match));
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a bid over the nominator's budget is refused (400) and the player isn't put up", async () => {
    const { match, nominator, budget, player } = await atFirstNomination();
    assert.deepEqual(
      await errorOf(
        await nominate({ id: match.id, playerId: player.id, passed: false, amount: budget + 1 }, nominator),
      ),
      { status: 400, error: `Bid must be a whole number from $0 to $${budget}.` },
    );
    assert.deepEqual(draft(await storedMatch(match.id)), draft(match));
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a Nomination match that's over takes no nominations (400)", async () => {
    const { match, nominator, player } = await atFirstNomination({ status: "cancelled" });
    assert.deepEqual(await errorOf(await nominate({ id: match.id, playerId: player.id, passed: true }, nominator)), {
      status: 400,
      error: "It's not time to nominate.",
    });
    assert.deepEqual(draft(await storedMatch(match.id)), draft(match));
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("in a match that isn't at a nomination, nominating is refused (400)", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    const player = match.state!.queue[0];
    assert.deepEqual(await errorOf(await nominate({ id: match.id, playerId: player.id, passed: true }, host)), {
      status: 400,
      error: "It's not time to nominate.",
    });
    assert.deepEqual(draft(await storedMatch(match.id)), draft(match));
  });

  test("someone outside the match can't nominate (400)", async () => {
    const { match, player } = await atFirstNomination();
    const outsider = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await nominate({ id: match.id, playerId: player.id, passed: true }, outsider)), {
      status: 400,
      error: "You're not in this match.",
    });
    assert.deepEqual(draft(await storedMatch(match.id)), draft(match));
  });

  test("when the match keeps changing under every try, the nomination is refused (409) and no bid is stored", async () => {
    const { match, nominator, player } = await atFirstNomination();
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id),
      () => nominate({ id: match.id, playerId: player.id, passed: false, amount: 2 }, nominator),
    );
    assert.equal(raced, 5, "one competing write before each of the five tries");
    assert.deepEqual(await errorOf(result), { status: 409, error: "The match changed. Try again." });
    assert.deepEqual(draft(await storedMatch(match.id)), { ...draft(match), version: 6 });
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await nominate({ id: noSuchMatch(), playerId: 1, passed: true }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't nominate (401)", async () => {
    const { match, player } = await atFirstNomination();
    assert.equal(
      (await errorOf(await nominate({ id: match.id, playerId: player.id, passed: true }, null))).status,
      401,
    );
    assert.deepEqual(draft(await storedMatch(match.id)), draft(match));
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a player who isn't in the pool, or no player at all, can't be nominated (400)", async () => {
    const { match, nominator } = await atFirstNomination();
    for (const playerId of [987654321, -1, "abc", null, undefined, { id: 1 }]) {
      assert.deepEqual(
        await errorOf(await nominate({ id: match.id, playerId, passed: true }, nominator)),
        { status: 400, error: "That player can't be nominated right now." },
        JSON.stringify(playerId),
      );
    }
    assert.deepEqual(draft(await storedMatch(match.id)), draft(match));
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a bid that isn't a whole number from $0 is refused (400) and nothing is nominated", async () => {
    const { match, nominator, budget, player } = await atFirstNomination();
    for (const amount of [-1, 1.5, "5", null, undefined, [3]]) {
      assert.deepEqual(
        await errorOf(await nominate({ id: match.id, playerId: player.id, passed: false, amount }, nominator)),
        { status: 400, error: `Bid must be a whole number from $0 to $${budget}.` },
        JSON.stringify(amount),
      );
    }
    assert.deepEqual(draft(await storedMatch(match.id)), draft(match));
    assert.deepEqual(await bidsOf(match.id), []);
  });

  test("a missing, non-text or over-long match id is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const id of [undefined, 7, "x".repeat(65)]) {
      assert.deepEqual(
        await errorOf(await nominate({ id, playerId: 1, passed: true }, player)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(id),
      );
    }
  });
});
