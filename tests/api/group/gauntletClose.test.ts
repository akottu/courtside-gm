/**
 * Action: anyone closes a game of The Cut whose clock has run out (POST
 * /api/group, { op: "gauntlet_close", id }): the open round closes with
 * whoever played it, and a game down to one GM settles. Before the clock runs
 * out it does nothing. Runs against the local Supabase stack: real sign-in,
 * real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { GauntletState } from "@/domain/pvp/groupGauntlet";
import { CUT_ROUND_COINS, CUT_WIN_COINS } from "@/domain/progression/coins";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  cpuSeat,
  cutLog,
  cutWith,
  groupRow,
  groupWith,
  guestJoins,
  guestPost,
  placesOf,
  playerSeat,
  storeCut,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const close = (id: unknown, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "gauntlet_close", id }, player));

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

/**
 * Starting state: a Cut between the host and a second GM, its round 1 clock
 * at `deadline`; the second GM has played round 1, the host hasn't.
 */
async function halfPlayed(deadline: string, opts: { legacy?: boolean } = {}) {
  const second = await playerSeat("Second");
  const cut = await cutWith({ others: [second], deadline, legacy: opts.legacy });
  const g = structuredClone(cut.gauntlet);
  g.players[1].log = [cutLog(1, 50)];
  await storeCut(cut.id, g);
  return { ...cut, second, gauntlet: g };
}

async function coinsOf(id: string): Promise<number> {
  const { data, error } = await admin.from("profiles").select("coins").eq("id", id).single();
  if (error) throw new Error(error.message);
  return data.coins as number;
}

/** The coins are paid after the answer (best effort): waits up to 3 s for `id`'s balance to reach `want`. */
async function coinsReach(id: string, want: number): Promise<number> {
  let coins = await coinsOf(id);
  for (let i = 0; i < 30 && coins !== want; i++) {
    await new Promise((r) => setTimeout(r, 100));
    coins = await coinsOf(id);
  }
  return coins;
}

describe("gauntlet_close", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("after the clock runs out, the GM who didn't play is out, the last one standing wins, and places are set", async () => {
    const cut = await halfPlayed(ago(60_000));
    const res = await close(cut.id, cut.second.player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const row = await groupRow(cut.id);
    assert.deepEqual([row.status, row.round_deadline], ["done", null]);
    const g = row.gauntlet as GauntletState;
    assert.deepEqual(g.elimination!.results, [{ round: 1, out: [cut.host.id], forfeit: true, tie: false }]);
    assert.deepEqual(
      g.players.map((p) => p.status),
      ["out", "cleared"],
    );
    assert.deepEqual(await placesOf(cut.id), { [cut.host.id]: 2, [cut.second.id]: 1 });
  });

  test("when it settles, the last one standing is paid for each round survived and the winner's coins on top; the GM cut in round 1 gets nothing", async () => {
    const cut = await halfPlayed(ago(60_000));
    const [hostBefore, secondBefore] = [await coinsOf(cut.host.id), await coinsOf(cut.second.id)];
    assert.equal((await close(cut.id, cut.second.player)).status, 200);
    // One round closed: the second GM survived it and is the last one standing.
    const want = secondBefore + CUT_ROUND_COINS + CUT_WIN_COINS;
    assert.equal(await coinsReach(cut.second.id, want), want);
    assert.equal(await coinsOf(cut.host.id), hostBefore);
  });

  test("anyone may close an expired game, even a player who isn't in it", async () => {
    const cut = await halfPlayed(ago(60_000));
    assert.equal((await close(cut.id, await newSignedInPlayer())).status, 200);
    assert.equal((await groupRow(cut.id)).status, "done");
  });

  test("a guest may close an expired game too", async () => {
    const lobby = await groupWith({ size: 4 });
    const guest = await guestJoins(lobby.id);
    const cut = await halfPlayed(ago(60_000));
    assert.equal((await POST(guestPost({ op: "gauntlet_close", id: cut.id }, guest))).status, 200);
    assert.equal((await groupRow(cut.id)).status, "done");
  });

  test("closing a game from before eliminations ends every run still climbing and settles it", async () => {
    const cut = await halfPlayed(ago(60_000), { legacy: true });
    assert.equal((await close(cut.id, cut.host)).status, 200);
    const row = await groupRow(cut.id);
    assert.equal(row.status, "done");
    const host = (row.gauntlet as GauntletState).players[0];
    assert.deepEqual([host.status, host.log.at(-1)!.forfeit], ["out", true]);
    assert.deepEqual(await placesOf(cut.id), { [cut.host.id]: 2, [cut.second.id]: 1 });
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("before the clock runs out, closing does nothing: the round stays open and nobody is out", async () => {
    const cut = await halfPlayed(new Date(Date.now() + 3600_000).toISOString());
    const res = await close(cut.id, cut.host);
    assert.deepEqual([res.status, await res.json()], [200, { ok: true }]);
    const row = await groupRow(cut.id);
    assert.deepEqual([row.status, row.version, row.gauntlet], ["active", 0, cut.gauntlet]);
    assert.deepEqual(await placesOf(cut.id), { [cut.host.id]: null, [cut.second.id]: null });
  });

  test("a game that has already finished is left as it is, even one from before eliminations", async () => {
    const cut = await cutWith({ others: [cpuSeat()], status: "done", deadline: ago(60_000), legacy: true });
    assert.equal((await close(cut.id, cut.host)).status, 200);
    const row = await groupRow(cut.id);
    assert.deepEqual([row.status, row.version, row.gauntlet], ["done", 0, cut.gauntlet]);
  });

  test("a running Playoff Run isn't a game of The Cut (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active", format: "rounds" });
    assert.deepEqual(await errorOf(await close(group.id, group.host)), {
      status: 400,
      error: "This isn't a game of The Cut.",
    });
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["active", 0]);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a group id that isn't text up to 64 characters is refused (400), and an unknown group is not found (404)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(await errorOf(await close(id, player)), { status: 400, error: "Bad match id." }, String(id));
    }
    assert.equal((await errorOf(await close(randomUUID(), player))).status, 404);
  });
});
