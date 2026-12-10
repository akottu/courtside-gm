/**
 * Action: a signed-in player reads their modes (GET /api/modes): every mode on
 * the unlock ladder (src/domain/progression/modeUnlocks.ts) with whether it's
 * open, how (free, owned), whether it's on sale and their progress toward it,
 * counted from their own saved CPU games and rated games (src/server/modeUnlocks.ts).
 * Runs against the local Supabase stack: real sign-in, real database, the real route.
 *
 * Signed-out and bad-token calls: tests/api/guards (noCredentials, badToken).
 *
 * Shared state: before the one-time keep-played-modes pass has run (a row in
 * one_time_updates), any mode a player has a game in counts as kept. Whether
 * that row exists depends on other runs, so these tests only give players
 * games in Standard, which nothing keeps: the answers are the same either way.
 * (The keep-earned-modes pass is only for accounts made before modes cost
 * coins: never these.)
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { MODE_UNLOCKS, MODE_UNLOCK_GAMES, type ModeStatus } from "@/domain/progression/modeUnlocks";
import { newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { getReq } from "../../helpers/siteApi";
import { addGames } from "../../helpers/adminCronApi";
import { openModes } from "../../helpers/modes";

const { admin } = useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/modes/route"));
});

/** `n` saved Standard games against the CPU, years back (out of any day's or week's counts), lost. */
const standardGames = (userId: string, n: number) =>
  addGames(
    Array.from({ length: n }, (_, i) => ({
      user_id: userId,
      mode: "cpu",
      user_won: false,
      played_at: `2011-04-0${i + 1}T12:00:00Z`,
    })),
  );

/** Starting state: the player's rated Standard record (a low rating, off every board). */
async function ratedStandard(userId: string, wins: number, losses: number) {
  const { error } = await admin
    .from("ratings")
    .insert({ user_id: userId, format: "standard", rating: 400, wins, losses });
  if (error) throw new Error(`ratings: ${error.message}`);
}

/** Action: the player reads their modes. Returns the statuses by id. */
async function modesOf(player: TestPlayer, query = ""): Promise<Map<string, ModeStatus>> {
  const res = await GET(getReq(`/api/modes${query}`, player));
  assert.equal(res.status, 200);
  const { modes } = (await res.json()) as { modes: ModeStatus[] };
  return new Map(modes.map((m) => [m.id, m]));
}

const openIds = (modes: Map<string, ModeStatus>) =>
  Array.from(modes.values())
    .filter((m) => m.unlocked)
    .map((m) => m.id);

describe("GET /api/modes", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a new player gets every mode on the ladder: only Standard open (free), the rest locked with no progress", async () => {
    const modes = await modesOf(await newSignedInPlayer());
    assert.deepEqual(
      Array.from(modes.keys()),
      MODE_UNLOCKS.map((m) => m.id),
    );
    assert.deepEqual(openIds(modes), ["standard"]);
    assert.equal(modes.get("standard")!.via, "free");
    assert.deepEqual(
      { ...modes.get("blacktop")! },
      {
        id: "blacktop",
        name: "Blacktop",
        after: "standard",
        afterName: "Standard",
        cost: MODE_UNLOCKS.find((m) => m.id === "blacktop")!.cost,
        unlocked: false,
        via: null,
        forSale: false,
        progress: 0,
        played: 0,
      },
    );
  });

  test("five saved Standard games put the first mode of each group on sale (not open), and count as Standard games played", async () => {
    const player = await newSignedInPlayer();
    await standardGames(player.id, MODE_UNLOCK_GAMES);
    const modes = await modesOf(player);
    assert.deepEqual(openIds(modes), ["standard"]);
    for (const id of ["blacktop", "mystery", "deficit", "gauntlet", "group-gauntlet"])
      assert.deepEqual([modes.get(id)!.forSale, modes.get(id)!.unlocked], [true, false], id);
    assert.equal(modes.get("blacktop")!.progress, MODE_UNLOCK_GAMES);
    assert.equal(modes.get("standard")!.played, MODE_UNLOCK_GAMES);
    // One step only: Full GM goes on sale from Blacktop, which they haven't played.
    assert.deepEqual([modes.get("full-gm")!.forSale, modes.get("full-gm")!.progress], [false, 0]);
  });

  test("rated Standard games count too: three wins and two losses online put Blacktop on sale", async () => {
    const player = await newSignedInPlayer();
    await ratedStandard(player.id, 3, 2);
    const modes = await modesOf(player);
    assert.deepEqual([modes.get("blacktop")!.forSale, modes.get("blacktop")!.unlocked], [true, false]);
    assert.equal(modes.get("standard")!.played, MODE_UNLOCK_GAMES);
  });

  test("on sale and bought, a mode is open (owned)", async () => {
    const player = await newSignedInPlayer();
    await standardGames(player.id, MODE_UNLOCK_GAMES);
    await openModes(player.id, "blacktop");
    const blacktop = (await modesOf(player)).get("blacktop")!;
    assert.deepEqual([blacktop.unlocked, blacktop.via, blacktop.forSale], [true, "owned", true]);
  });

  test("a bought mode shows open (owned), with the mode before it still locked", async () => {
    const player = await newSignedInPlayer();
    await openModes(player.id, "downhill");
    const modes = await modesOf(player);
    assert.deepEqual(openIds(modes), ["standard", "downhill"]);
    assert.equal(modes.get("downhill")!.via, "owned");
    assert.equal(modes.get("falling-price")!.unlocked, false);
  });

  // ── Sad path: the modes stay locked ─────────────────────────────────────────

  test("one Standard game short of five: Blacktop stays locked and off sale, showing 4 of 5", async () => {
    const player = await newSignedInPlayer();
    await standardGames(player.id, MODE_UNLOCK_GAMES - 1);
    const blacktop = (await modesOf(player)).get("blacktop")!;
    assert.deepEqual([blacktop.unlocked, blacktop.forSale, blacktop.progress], [false, false, MODE_UNLOCK_GAMES - 1]);
  });

  test("CPU and rated games aren't added together: three of each leave Blacktop locked at 3", async () => {
    const player = await newSignedInPlayer();
    await standardGames(player.id, 3);
    await ratedStandard(player.id, 2, 1);
    const blacktop = (await modesOf(player)).get("blacktop")!;
    assert.deepEqual([blacktop.forSale, blacktop.progress], [false, 3]);
  });

  test("another player's games and purchases don't open anything for the caller", async () => {
    const other = await newSignedInPlayer();
    await standardGames(other.id, MODE_UNLOCK_GAMES);
    await ratedStandard(other.id, MODE_UNLOCK_GAMES, 0);
    await openModes(other.id, "downhill");
    const modes = await modesOf(await newSignedInPlayer());
    assert.deepEqual(openIds(modes), ["standard"]);
    assert.equal(modes.get("blacktop")!.progress, 0);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a userId in the address is ignored: the caller gets their own modes, not that player's", async () => {
    const other = await newSignedInPlayer();
    await openModes(other.id, "downhill");
    const modes = await modesOf(await newSignedInPlayer(), `?userId=${other.id}&id=${other.id}`);
    assert.deepEqual(openIds(modes), ["standard"]);
  });
});
