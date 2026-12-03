/**
 * Action: a GM in a game of The Cut looks at one GM's finished round: their
 * draft and (in games from before eliminations) the series (POST /api/group,
 * { op: "gauntlet_round", id, userId, round }). Nobody can scout a round
 * before playing it themselves; once the game is over, anyone can look. Runs
 * against the local Supabase stack: real sign-in, real database, the real
 * route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { DraftState } from "@/domain/draft/draft";
import { scoreGauntletRound } from "@/domain/pvp/groupGauntlet";
import { withSeed } from "@/domain/rng";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  cutLog,
  cutRoundDraft,
  cutRoundSeed,
  cutWith,
  groupWith,
  playerSeat,
  storeCut,
  type Seat,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const view = (id: unknown, userId: unknown, round: unknown, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "gauntlet_round", id, userId, round }, player));

/**
 * Starting state: a Cut between the host and a second GM. The second GM has
 * played round 1 (its draft kept, no series, as eliminations keep it); with
 * `hostPlayed`, the host has too.
 */
async function secondPlayed(opts: { hostPlayed?: boolean; status?: "done"; legacy?: boolean } = {}) {
  const second = await playerSeat("Second");
  const cut = await cutWith({ others: [second], status: opts.status, legacy: opts.legacy });
  const g = structuredClone(cut.gauntlet);
  g.players[1].log = [cutLog(1, 50)];
  if (opts.hostPlayed) g.players[0].log = [cutLog(1, 40)];
  await storeCut(cut.id, g);
  const draft = cutRoundDraft(cut.seed, 1, cut.gauntlet.rounds[0]);
  const series = opts.legacy ? withSeed(cutRoundSeed(cut.seed, 1), () => scoreGauntletRound(draft, 1).series) : {};
  await keepRound(cut.id, second, draft, series);
  if (opts.hostPlayed) await keepRound(cut.id, { id: cut.host.id, name: "Host GM" }, draft, {});
  return { ...cut, second, draft, series };
}

async function keepRound(id: string, seat: Seat, draft: DraftState, series: unknown) {
  const res = await admin
    .from("group_gauntlet_rounds")
    .insert({ match_id: id, user_id: seat.id, round: 1, draft, series });
  assert.equal(res.error, null);
}

describe("gauntlet_round", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a GM who has played a round sees another GM's draft in it (no series in an elimination round)", async () => {
    const cut = await secondPlayed({ hostPlayed: true });
    const res = await view(cut.id, cut.second.id, 1, cut.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { draft: cut.draft, series: null });
  });

  test("a GM sees their own finished round", async () => {
    const cut = await secondPlayed();
    const res = await view(cut.id, cut.second.id, 1, cut.second.player);
    assert.deepEqual([res.status, await res.json()], [200, { draft: cut.draft, series: null }]);
  });

  test("in a game from before eliminations, the round's series comes with the draft", async () => {
    const cut = await secondPlayed({ hostPlayed: true, legacy: true });
    const res = await view(cut.id, cut.second.id, 1, cut.host);
    assert.deepEqual(await res.json(), { draft: cut.draft, series: cut.series });
  });

  test("once the game is over, anyone can look, even a player who wasn't in it", async () => {
    const cut = await secondPlayed({ status: "done" });
    const res = await view(cut.id, cut.second.id, 1, await newSignedInPlayer());
    assert.deepEqual([res.status, await res.json()], [200, { draft: cut.draft, series: null }]);
  });

  test("a round that has closed can be looked at by a GM who didn't play it", async () => {
    const cut = await secondPlayed();
    const { data } = await admin.from("group_matches").select("gauntlet").eq("id", cut.id).single();
    const g = (data as { gauntlet: typeof cut.gauntlet }).gauntlet;
    g.elimination!.results = [{ round: 1, out: [], forfeit: false, tie: true }];
    g.elimination!.round = 2;
    await storeCut(cut.id, g);
    assert.equal((await view(cut.id, cut.second.id, 1, cut.host)).status, 200);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a GM who hasn't played the open round can't scout someone else's (403)", async () => {
    const cut = await secondPlayed();
    assert.deepEqual(await errorOf(await view(cut.id, cut.second.id, 1, cut.host)), {
      status: 403,
      error: "Play this round yourself to see how others did in it.",
    });
  });

  test("a player who isn't in a running game can't look at its rounds (403)", async () => {
    const cut = await secondPlayed();
    assert.deepEqual(await errorOf(await view(cut.id, cut.second.id, 1, await newSignedInPlayer())), {
      status: 403,
      error: "You're not in this game.",
    });
  });

  test("a round nobody kept is not found (404)", async () => {
    const cut = await secondPlayed({ hostPlayed: true });
    assert.deepEqual(await errorOf(await view(cut.id, cut.second.id, 2, cut.second.player)), {
      status: 404,
      error: "No round there.",
    });
  });

  test("a Playoff Run has no Cut rounds (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active", format: "rounds" });
    assert.deepEqual(await errorOf(await view(group.id, group.host.id, 1, group.host)), {
      status: 400,
      error: "This isn't a game of The Cut.",
    });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a round or GM that isn't a real one names no round (404)", async () => {
    const cut = await secondPlayed({ status: "done" });
    for (const [userId, round] of [
      [cut.second.id, "first"],
      [cut.second.id, null],
      [undefined, 1],
      [{ id: cut.second.id }, 1],
    ]) {
      assert.equal(
        (await errorOf(await view(cut.id, userId, round, cut.second.player))).status,
        404,
        JSON.stringify([userId, round]),
      );
    }
  });

  test("a group id that isn't text up to 64 characters is refused (400), and an unknown group is not found (404)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(
        await errorOf(await view(id, player.id, 1, player)),
        { status: 400, error: "Bad match id." },
        String(id),
      );
    }
    assert.equal((await errorOf(await view(randomUUID(), player.id, 1, player))).status, 404);
  });
});
