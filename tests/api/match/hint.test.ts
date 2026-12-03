/**
 * Action: in a Mystery match, a player spends budget on a hint about the
 * hidden player up for bid (POST /api/match, { op: "hint", id, hint }). The
 * cost comes out of their budget in the real (hidden) draft, the facts go
 * where only they can read them (match_hints), and the move clock keeps
 * running. Runs against the local Supabase stack: real sign-in, real database,
 * the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import { HINT_COSTS, revealHint } from "@/domain/modes/mystery";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  agoIso,
  bumpMystery,
  hiddenDraft,
  hiddenDraftInsert,
  hintsOf,
  matchRequest,
  mysteryMatch,
  noSuchMatch,
  opponentNamed,
  storedMatch,
  waitingMatch,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";

const { admin } = useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const buy = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "hint", ...body }, player));

const DEADLINE = new Date(Date.now() + 60 * 60_000).toISOString();
const LAST_MOVE = agoIso(5 * 60_000);
/** The clock as stored: a hint isn't a move, so neither changes. */
const clockOf = (m: MatchRow) => [new Date(m.round_deadline!).getTime(), new Date(m.last_move_at).getTime()];

/** Starting state: a signed-in host and an opponent in a Mystery match at its first bid, with a running clock. */
async function mystery(over: Partial<MatchRow> = {}, edit?: Parameters<typeof mysteryMatch>[3]) {
  const host = await newSignedInPlayer();
  const guest = await opponentNamed("Guest");
  const { match, real } = await mysteryMatch(
    host.id,
    guest,
    { round_deadline: DEADLINE, last_move_at: LAST_MOVE, ...over },
    edit,
  );
  return { host, guest, match, real, up: real.currentPlayer! };
}

/** Starting state: hints this player already bought this turn. */
async function bought(matchId: string, userId: string, revealed: object, spent: number) {
  const { error } = await admin
    .from("match_hints")
    .insert({ match_id: matchId, user_id: userId, turn: 0, revealed, spent });
  assert.equal(error, null);
}

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "hint" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a hint is paid from the buyer's budget in the hidden draft, its facts stored for them alone, and the clock keeps running", async () => {
    const { host, match, real, up } = await mystery();
    const res = await buy({ id: match.id, hint: "position" }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await hintsOf(match.id, host.id), [
      { turn: 0, revealed: { position: up.positions[0] }, spent: HINT_COSTS.position },
    ]);
    const after = await storedMatch(match.id);
    assert.equal(after.version, 2);
    const hidden = await hiddenDraft(match.id, 2);
    assert.deepEqual(
      [hidden!.userBudget, hidden!.cpuBudget, hidden!.currentPlayer!.id],
      [real.userBudget - HINT_COSTS.position, real.cpuBudget, up.id],
    );
    assert.notEqual(after.state!.currentPlayer!.id, up.id, "the row players read still hides the player");
    assert.deepEqual(clockOf(after), clockOf(match));
  });

  test("the guest's hint comes out of the guest's budget", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const { match, real } = await mysteryMatch(host, guest.id);
    assert.equal((await buy({ id: match.id, hint: "rating" }, guest)).status, 200);
    const hidden = await hiddenDraft(match.id, 2);
    assert.deepEqual([hidden!.userBudget, hidden!.cpuBudget], [real.userBudget, real.cpuBudget - HINT_COSTS.rating]);
    assert.deepEqual(await hintsOf(match.id, guest.id), [
      { turn: 0, revealed: revealHint(real.currentPlayer!, "rating"), spent: HINT_COSTS.rating },
    ]);
    assert.deepEqual(await hintsOf(match.id, host), [], "the host learns nothing");
  });

  test("a second hint adds to what the player already knows, and to what they've spent", async () => {
    const { host, match, up } = await mystery();
    await bought(match.id, host.id, { position: up.positions[0] }, 1);
    assert.equal((await buy({ id: match.id, hint: "era" }, host)).status, 200);
    assert.deepEqual(await hintsOf(match.id, host.id), [
      { turn: 0, revealed: { position: up.positions[0], era: up.era }, spent: 1 + HINT_COSTS.era },
    ]);
  });

  test("a hint whose facts the player already knows costs nothing", async () => {
    const { host, match, up } = await mystery();
    const known = revealHint(up, "rating"); // covers everything the tier hint shows
    await bought(match.id, host.id, known, HINT_COSTS.rating);
    assert.equal((await buy({ id: match.id, hint: "tier" }, host)).status, 200);
    assert.equal((await storedMatch(match.id)).version, 1, "no budget taken");
    assert.deepEqual(await hintsOf(match.id, host.id), [{ turn: 0, revealed: known, spent: HINT_COSTS.rating }]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a hint the player can't afford is refused (400): no budget taken, nothing revealed", async () => {
    const { host, match } = await mystery({}, (s) => ({ ...s, userBudget: HINT_COSTS.rating - 1 }));
    assert.deepEqual(await errorOf(await buy({ id: match.id, hint: "rating" }, host)), {
      status: 400,
      error: `That hint costs $${HINT_COSTS.rating}; you have $${HINT_COSTS.rating - 1}.`,
    });
    assert.equal((await storedMatch(match.id)).version, 1);
    assert.deepEqual(await hintsOf(match.id, host.id), []);
  });

  test("after bidding on the player, a hint about them is refused (400)", async () => {
    const { host, match } = await mystery({ host_bid_in: true });
    assert.deepEqual(await errorOf(await buy({ id: match.id, hint: "era" }, host)), {
      status: 400,
      error: "You've already bid on this player.",
    });
    assert.deepEqual(await hintsOf(match.id, host.id), []);
  });

  test("hints are only sold in Mystery (400)", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    assert.deepEqual(await errorOf(await buy({ id: match.id, hint: "era" }, host)), {
      status: 400,
      error: "Hints are only in Mystery.",
    });
    assert.equal((await storedMatch(match.id)).version, 1);
    assert.deepEqual(await hintsOf(match.id, host.id), []);
  });

  test("a Mystery match nobody has joined has no player up for a hint (400)", async () => {
    const host = await newSignedInPlayer();
    const match = await waitingMatch(host.id, { mode: "mystery" });
    assert.deepEqual(await errorOf(await buy({ id: match.id, hint: "era" }, host)), {
      status: 400,
      error: "There's no player up for bid.",
    });
    assert.deepEqual(await hintsOf(match.id, host.id), []);
  });

  test("someone outside the match can't buy a hint about its player (403)", async () => {
    const { match } = await mystery();
    const outsider = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await buy({ id: match.id, hint: "rating" }, outsider)), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.deepEqual(await hintsOf(match.id, outsider.id), []);
    assert.equal((await storedMatch(match.id)).version, 1);
  });

  test("when the match keeps changing under every try, the hint is refused (409): nothing revealed or charged", async () => {
    const { host, match, real } = await mystery();
    const { result, raced } = await withRace(
      hiddenDraftInsert(match.id),
      () => bumpMystery(match.id),
      () => buy({ id: match.id, hint: "position" }, host),
    );
    assert.equal(raced, 5, "one competing move before each of the five tries");
    assert.deepEqual(await errorOf(result), { status: 409, error: "The match changed. Try again." });
    assert.deepEqual(await hintsOf(match.id, host.id), []);
    const after = await storedMatch(match.id);
    assert.equal(after.version, 6);
    assert.equal((await hiddenDraft(match.id, 6))!.userBudget, real.userBudget);
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await buy({ id: noSuchMatch(), hint: "era" }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't buy a hint (401)", async () => {
    const { match } = await mystery();
    assert.equal((await errorOf(await buy({ id: match.id, hint: "era" }, null))).status, 401);
    assert.equal((await storedMatch(match.id)).version, 1);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a hint that isn't one of the five is refused (400) and nothing is charged", async () => {
    const { host, match } = await mystery();
    for (const hint of ["price", "Rating", "", 3, null, undefined, ["era"], { era: true }, "toString"]) {
      assert.deepEqual(
        await errorOf(await buy({ id: match.id, hint }, host)),
        { status: 400, error: "Unknown hint." },
        JSON.stringify(hint),
      );
    }
    assert.equal((await storedMatch(match.id)).version, 1);
    assert.deepEqual(await hintsOf(match.id, host.id), []);
  });

  test("a missing, non-text or over-long match id is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const id of [undefined, 7, "x".repeat(65)]) {
      assert.deepEqual(
        await errorOf(await buy({ id, hint: "era" }, player)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(id),
      );
    }
  });
});
