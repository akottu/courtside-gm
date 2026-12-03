/**
 * Action: a GM in a game of The Cut makes one move (a bid, a pass or a roster
 * slot) in their open round (POST /api/group, { op: "gauntlet_move", id,
 * round, version, move }). The answer is every draft state up to their next
 * decision; the move that ends the draft scores the round. Runs against the
 * local Supabase stack: real sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { DraftState } from "@/domain/draft/draft";
import {
  applyGauntletMove,
  scoreEliminationRound,
  scoreGauntletRound,
  type GauntletMove,
  type GauntletState,
} from "@/domain/pvp/groupGauntlet";
import { withSeed } from "@/domain/rng";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  cpuSeat,
  cutLog,
  cutRoundDraft,
  cutRoundSeed,
  cutRoundsOf,
  cutRunOf,
  cutWith,
  groupRow,
  openCutRun,
  playerSeat,
  storeCut,
  withCompetingWrite,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const move = (id: unknown, body: { round?: unknown; version?: unknown; move?: unknown }, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "gauntlet_move", id, ...body }, player));

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

/** One move as the server makes it: on a fresh copy of the round's seed. */
const apply = (seed: string, round: number, draft: DraftState, m: GauntletMove) =>
  withSeed(cutRoundSeed(seed, round), () => applyGauntletMove(draft, m));

/** The move that's always allowed at a decision: a pass while bidding, the first open slot while placing. */
const easyMove = (d: DraftState): GauntletMove =>
  d.phase === "placing" ? { slot: d.placementOptions![0] } : { pass: true };

/** The draft one move before it ends, passing on everyone (and taking the first open slot). */
function lastDecision(seed: string, round: number, start: DraftState): DraftState {
  let d = start;
  for (let i = 0; i < 100; i++) {
    const next = apply(seed, round, d, easyMove(d)).at(-1)!;
    if (next.phase === "done") return d;
    d = next;
  }
  throw new Error("the draft never ended");
}

/** Starting state: a Cut with the host's round-1 draft open at version 1. */
async function openRound(others: Parameters<typeof cutWith>[0] = {}) {
  const cut = await cutWith(others);
  const draft = cutRoundDraft(cut.seed, 1, cut.gauntlet.rounds[0]);
  await openCutRun(cut.id, cut.host.id, 1, draft, 1);
  return { ...cut, draft };
}

/** Starting state: as openRound, but the host's draft is one move from its end (stored at version 4). */
async function lastMoveOpen(options: Parameters<typeof cutWith>[0], edit?: (g: GauntletState) => void) {
  const cut = await cutWith(options);
  if (edit) {
    const g = structuredClone(cut.gauntlet);
    edit(g);
    await storeCut(cut.id, g);
  }
  const draft = lastDecision(cut.seed, 1, cutRoundDraft(cut.seed, 1, cut.gauntlet.rounds[0]));
  await openCutRun(cut.id, cut.host.id, 1, draft, 4);
  return { ...cut, draft };
}

const entryOf = async (id: string, userId: string) =>
  ((await groupRow(id)).gauntlet as GauntletState).players.find((p) => p.userId === userId)!;

describe("gauntlet_move", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a pass mid-draft: the answer is every state to the GM's next decision, and the run is saved one version on", async () => {
    const cut = await openRound({ others: [cpuSeat()] });
    const res = await move(cut.id, { round: 1, version: 1, move: { pass: true } }, cut.host);
    assert.equal(res.status, 200);
    const frames = apply(cut.seed, 1, cut.draft, { pass: true });
    assert.deepEqual(await res.json(), { frames, version: 2 });
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: frames.at(-1), version: 2 });
  });

  test("a bid within the budget is played the same way", async () => {
    const cut = await openRound({ others: [cpuSeat()] });
    const res = await move(cut.id, { round: 1, version: 1, move: { bid: 1 } }, cut.host);
    assert.equal(res.status, 200);
    const frames = apply(cut.seed, 1, cut.draft, { bid: 1 });
    assert.deepEqual((await res.json()).frames, frames);
    assert.deepEqual((await cutRunOf(cut.id, cut.host.id))!.draft, frames.at(-1));
  });

  test("the move that ends the draft scores the round: the run is closed, the round kept, and the score logged", async () => {
    const cut = await lastMoveOpen({ others: [await playerSeat(), await playerSeat()] });
    const m = easyMove(cut.draft);
    const res = await move(cut.id, { round: 1, version: 4, move: m }, cut.host);
    assert.equal(res.status, 200);
    const final = apply(cut.seed, 1, cut.draft, m).at(-1)!;
    const log = scoreEliminationRound(final, 1);
    const json = await res.json();
    assert.deepEqual(json.log, log);
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: null, version: 5 });
    assert.deepEqual(await cutRoundsOf(cut.id), [{ user_id: cut.host.id, round: 1, draft: final, series: {} }]);
    assert.deepEqual((await entryOf(cut.id, cut.host.id)).log, [log]);
    assert.equal(
      ((await groupRow(cut.id)).gauntlet as GauntletState).elimination!.results.length,
      0,
      "others still to play",
    );
  });

  test("the last GM to finish a round closes it: the lowest team score is cut and round 2 opens", async () => {
    const second = await playerSeat("Second");
    const third = await playerSeat("Third");
    const cut = await lastMoveOpen({ others: [second, third] }, (g) => {
      g.players[1].log = [cutLog(1, -1000)];
      g.players[2].log = [cutLog(1, -999)];
    });
    assert.equal((await move(cut.id, { round: 1, version: 4, move: easyMove(cut.draft) }, cut.host)).status, 200);
    const g = (await groupRow(cut.id)).gauntlet as GauntletState;
    assert.deepEqual(g.elimination!.results, [{ round: 1, out: [second.id], forfeit: false, tie: false }]);
    assert.equal(g.elimination!.round, 2);
    assert.deepEqual(
      g.players.map((p) => p.status),
      ["playing", "out", "playing"],
    );
  });

  test("in a game from before eliminations, the move that ends the draft plays the round's series", async () => {
    const cut = await lastMoveOpen({ others: [cpuSeat()], legacy: true });
    const m = easyMove(cut.draft);
    const res = await move(cut.id, { round: 1, version: 4, move: m }, cut.host);
    assert.equal(res.status, 200);
    const final = apply(cut.seed, 1, cut.draft, m).at(-1)!;
    const { series, log } = withSeed(cutRoundSeed(cut.seed, 1), () => scoreGauntletRound(final, 1));
    const json = await res.json();
    assert.deepEqual([json.series, json.log], [series, log]);
    assert.deepEqual(await cutRoundsOf(cut.id), [{ user_id: cut.host.id, round: 1, draft: final, series }]);
    assert.deepEqual((await entryOf(cut.id, cut.host.id)).log, [log]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a move for a round that isn't the GM's open one is refused (409) and the run is unchanged", async () => {
    const cut = await openRound({ others: [cpuSeat()] });
    assert.deepEqual(await errorOf(await move(cut.id, { round: 2, version: 1, move: { pass: true } }, cut.host)), {
      status: 409,
      error: "That round is already over. Reload.",
    });
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: cut.draft, version: 1 });
  });

  test("a move from an out-of-date screen (an old version) is refused (409) and the run is unchanged", async () => {
    const cut = await openRound({ others: [cpuSeat()] });
    assert.deepEqual(await errorOf(await move(cut.id, { round: 1, version: 0, move: { pass: true } }, cut.host)), {
      status: 409,
      error: "Your draft is out of date. Reload.",
    });
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: cut.draft, version: 1 });
  });

  test("a move before the round has been opened is refused (409)", async () => {
    const cut = await cutWith({ others: [cpuSeat()] });
    assert.deepEqual(await errorOf(await move(cut.id, { round: 1, version: 1, move: { pass: true } }, cut.host)), {
      status: 409,
      error: "Start the round first.",
    });
    assert.equal(await cutRunOf(cut.id, cut.host.id), null);
  });

  test("a move in round 2 while the GM's kept run is round 1's finished draft is refused (409): open round 2 first", async () => {
    const cut = await cutWith({ others: [await playerSeat(), await playerSeat()] });
    const g = structuredClone(cut.gauntlet);
    g.elimination!.round = 2;
    g.elimination!.results = [{ round: 1, out: [g.players[2].userId], forfeit: false, tie: false }];
    g.players[0].log = [cutLog(1, 50)];
    g.players[1].log = [cutLog(1, 40)];
    g.players[2] = { ...g.players[2], status: "out", outRound: 1, log: [cutLog(1, 30)] };
    await storeCut(cut.id, g);
    await openCutRun(cut.id, cut.host.id, 1, null, 5); // round 1 played to the end
    assert.deepEqual(await errorOf(await move(cut.id, { round: 2, version: 5, move: { pass: true } }, cut.host)), {
      status: 409,
      error: "Start the round first.",
    });
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: null, version: 5 });
  });

  test("a player who isn't in the game can't move (403)", async () => {
    const cut = await openRound({ others: [cpuSeat()] });
    const res = await move(cut.id, { round: 1, version: 1, move: { pass: true } }, await newSignedInPlayer());
    assert.deepEqual(await errorOf(res), { status: 403, error: "You're not in this game." });
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: cut.draft, version: 1 });
  });

  test("once the round's clock has run out, no more moves (400) and the run is unchanged", async () => {
    const cut = await openRound({ others: [await playerSeat()], deadline: ago(60_000) });
    assert.deepEqual(await errorOf(await move(cut.id, { round: 1, version: 1, move: { pass: true } }, cut.host)), {
      status: 400,
      error: "Time's up on this round.",
    });
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: cut.draft, version: 1 });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a move that isn't a bid, a pass or a slot is refused (400) and the run is unchanged", async () => {
    const cut = await openRound({ others: [cpuSeat()] });
    for (const m of [undefined, null, {}, { pass: false }, { bid: "5" }, { slot: "0" }, "pass", [1]]) {
      assert.deepEqual(
        await errorOf(await move(cut.id, { round: 1, version: 1, move: m }, cut.host)),
        { status: 400, error: "Bad move." },
        JSON.stringify(m),
      );
    }
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: cut.draft, version: 1 });
  });

  test("a bid that isn't a whole number from $0 to the budget, or a slot while bidding, is refused (400)", async () => {
    const cut = await openRound({ others: [cpuSeat()] });
    const budget = cut.draft.userBudget;
    const cases: [GauntletMove, string][] = [
      [{ bid: budget + 1 }, `Bid must be a whole number from $0 to $${budget}.`],
      [{ bid: -1 }, `Bid must be a whole number from $0 to $${budget}.`],
      [{ bid: 1.5 }, `Bid must be a whole number from $0 to $${budget}.`],
      [{ slot: 0 }, "That slot isn't open."],
    ];
    for (const [m, error] of cases) {
      assert.deepEqual(
        await errorOf(await move(cut.id, { round: 1, version: 1, move: m }, cut.host)),
        { status: 400, error },
        JSON.stringify(m),
      );
    }
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: cut.draft, version: 1 });
  });

  test("a group id that isn't text up to 64 characters is refused (400), and an unknown group is not found (404)", async () => {
    const player = await newSignedInPlayer();
    const body = { round: 1, version: 1, move: { pass: true } };
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(
        await errorOf(await move(id, body, player)),
        { status: 400, error: "Bad match id." },
        String(id),
      );
    }
    assert.equal((await errorOf(await move(randomUUID(), body, player))).status, 404);
  });
});

// ── Race (run alone: it wraps fetch) ─────────────────────────────────────────

test("when the GM's move from another tab is saved first, this one is refused (409) and the other one stands", async () => {
  const cut = await openRound({ others: [cpuSeat()] });
  const fromOtherTab = apply(cut.seed, 1, cut.draft, { bid: 1 }).at(-1)!;
  const res = await withCompetingWrite(
    { method: "PATCH", table: "group_gauntlet_runs", groupId: cut.id },
    async () => {
      const other = await admin
        .from("group_gauntlet_runs")
        .update({ draft: fromOtherTab, version: 2 })
        .eq("match_id", cut.id)
        .eq("user_id", cut.host.id);
      assert.equal(other.error, null);
    },
    () => move(cut.id, { round: 1, version: 1, move: { pass: true } }, cut.host),
  );
  assert.deepEqual(await errorOf(res), { status: 409, error: "Your draft is out of date. Reload." });
  assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: fromOtherTab, version: 2 });
});
