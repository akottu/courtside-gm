/**
 * Action: a GM in a game of The Cut opens (or resumes) their draft for the
 * round they have to play (POST /api/group, { op: "gauntlet_play", id }).
 * Every GM gets the same opening draft in a round, dealt from the group's
 * secret seed. Runs against the local Supabase stack: real sign-in, real
 * database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { applyGauntletMove } from "@/domain/pvp/groupGauntlet";
import { withSeed } from "@/domain/rng";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  cpuSeat,
  cutLog,
  cutRoundDraft,
  cutRoundSeed,
  cutRunOf,
  cutWith,
  groupRow,
  groupWith,
  openCutRun,
  playerSeat,
  storeCut,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const play = (id: unknown, player: TestPlayer | null) => POST(post("/api/group", { op: "gauntlet_play", id }, player));

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

describe("gauntlet_play", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a GM opens round 1: they get the round's opening draft, it's kept as their open run, and they're marked in it", async () => {
    const cut = await cutWith({ others: [await playerSeat("Second")] });
    const res = await play(cut.id, cut.host);
    assert.equal(res.status, 200);
    const draft = cutRoundDraft(cut.seed, 1, cut.gauntlet.rounds[0]);
    assert.deepEqual(await res.json(), { round: 1, draft, version: 1 });
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft, version: 1 });
    const g = (await groupRow(cut.id)).gauntlet as typeof cut.gauntlet;
    assert.deepEqual(
      g.players.map((p) => [p.userId, p.inRound]),
      [
        [cut.host.id, 1],
        [cut.seats[1].id, null],
      ],
    );
  });

  test("every GM in the group is dealt the same opening draft for a round", async () => {
    const second = await playerSeat("Second");
    const cut = await cutWith({ others: [second] });
    const host = await (await play(cut.id, cut.host)).json();
    const other = await (await play(cut.id, second.player)).json();
    assert.deepEqual(other.draft, host.draft);
  });

  test("opening a round already in progress resumes it where the GM left off, without a new deal", async () => {
    const cut = await cutWith({ others: [cpuSeat()] });
    const fresh = cutRoundDraft(cut.seed, 1, cut.gauntlet.rounds[0]);
    const midway = withSeed(cutRoundSeed(cut.seed, 1), () => applyGauntletMove(fresh, { pass: true })).at(-1)!;
    await openCutRun(cut.id, cut.host.id, 1, midway, 2);
    const res = await play(cut.id, cut.host);
    assert.deepEqual(await res.json(), { round: 1, draft: midway, version: 2, seed: cutRoundSeed(cut.seed, 1) });
    assert.deepEqual(await cutRunOf(cut.id, cut.host.id), { round: 1, draft: midway, version: 2 });
  });

  test("against CPUs only, the GM also gets the round's seed, so the browser can play each move at once", async () => {
    const cut = await cutWith({ others: [cpuSeat(1, "rookie"), cpuSeat(2, "legend")] });
    const res = await play(cut.id, cut.host);
    assert.equal(res.status, 200);
    const draft = cutRoundDraft(cut.seed, 1, cut.gauntlet.rounds[0]);
    assert.deepEqual(await res.json(), { round: 1, draft, version: 1, seed: cutRoundSeed(cut.seed, 1) });
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("with another person at the table, the round's seed is never sent (it would show the CPUs' bids)", async () => {
    const cut = await cutWith({ others: [await playerSeat("Second"), cpuSeat()] });
    const res = await play(cut.id, cut.host);
    assert.equal(res.status, 200);
    assert.ok(!("seed" in (await res.json())), "no seed in the answer");
  });

  test("a player who isn't in the game can't open a round (403) and no run is kept for them", async () => {
    const cut = await cutWith({ others: [cpuSeat()] });
    const outsider = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await play(cut.id, outsider)), { status: 403, error: "You're not in this game." });
    assert.equal(await cutRunOf(cut.id, outsider.id), null);
  });

  test("a GM who has played this round waits for the others (400) and gets no new draft", async () => {
    const cut = await cutWith({ others: [await playerSeat()] });
    const g = structuredClone(cut.gauntlet);
    g.players[0].log = [cutLog(1, 50)];
    await storeCut(cut.id, g);
    assert.deepEqual(await errorOf(await play(cut.id, cut.host)), {
      status: 400,
      error: "You've played this round. Waiting on the others.",
    });
    assert.equal(await cutRunOf(cut.id, cut.host.id), null);
  });

  test("a GM who has been cut can't play on (400)", async () => {
    const cut = await cutWith({ others: [await playerSeat(), await playerSeat()] });
    const g = structuredClone(cut.gauntlet);
    g.players[0] = { ...g.players[0], status: "out", outRound: 1, log: [cutLog(1, 10)] };
    g.elimination!.round = 2;
    await storeCut(cut.id, g);
    assert.deepEqual(await errorOf(await play(cut.id, cut.host)), {
      status: 400,
      error: "You've been cut from this one.",
    });
    assert.equal(await cutRunOf(cut.id, cut.host.id), null);
  });

  test("once the round's clock has run out, it can't be opened (400): the round closes and whoever didn't play is out", async () => {
    const second = await playerSeat("Second");
    const third = await playerSeat("Third");
    const cut = await cutWith({ others: [second, third], deadline: ago(60_000) });
    const g = structuredClone(cut.gauntlet);
    g.players[1].log = [cutLog(1, 50)];
    g.players[2].log = [cutLog(1, 40)];
    await storeCut(cut.id, g);
    assert.deepEqual(await errorOf(await play(cut.id, cut.host)), { status: 400, error: "Time's up on this round." });
    assert.equal(await cutRunOf(cut.id, cut.host.id), null);
    const after = (await groupRow(cut.id)).gauntlet as typeof g;
    assert.deepEqual(after.elimination!.results, [{ round: 1, out: [cut.host.id], forfeit: true, tie: false }]);
    assert.equal(after.players[0].status, "out");
  });

  test("a game that isn't running can't be played (400)", async () => {
    const cut = await cutWith({ others: [cpuSeat()], status: "done" });
    assert.deepEqual(await errorOf(await play(cut.id, cut.host)), { status: 400, error: "This game isn't running." });
    assert.equal(await cutRunOf(cut.id, cut.host.id), null);
  });

  test("a Playoff Run isn't a game of The Cut (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active", format: "rounds" });
    assert.deepEqual(await errorOf(await play(group.id, group.host)), {
      status: 400,
      error: "This isn't a game of The Cut.",
    });
    const { data } = await admin.from("group_gauntlet_runs").select("user_id").eq("match_id", group.id);
    assert.deepEqual(data, []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a group id that isn't text up to 64 characters is refused (400), and an unknown group is not found (404)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(await errorOf(await play(id, player)), { status: 400, error: "Bad match id." }, String(id));
    }
    assert.equal((await errorOf(await play(randomUUID(), player))).status, 404);
  });
});
