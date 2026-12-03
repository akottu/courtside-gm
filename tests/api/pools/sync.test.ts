/**
 * Action: a signed-in player re-checks their wins for roster-based pool
 * unlocks (POST /api/pools/sync → { unlocked }). Every game they won is
 * checked against the unlock rules (`checkPoolUnlocks`); pools newly earned
 * are added to profiles.unlocked_pools and returned. Runs against the local
 * Supabase stack; each test makes its own players and games.
 *
 * Invalid input: n/a, the route reads no body; the caller (their token) is the only input.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { checkPoolUnlocks } from "@/domain/progression/poolUnlocks";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { playerWithProfile, profileOf, savedGame } from "../../helpers/economyApi";
import { realPlayer } from "../../helpers/draft";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/pools/sync/route"));
});

const ids = (...names: string[]) => names.map((n) => realPlayer(n).id);
/** Five 90s Bulls and Jazz greats: MVPs, champions, All-Stars. */
const LEGENDS = ids("Michael Jordan", "Scottie Pippen", "Dennis Rodman", "Karl Malone", "John Stockton");
/** Today's players, a different set of unlocks. */
const MODERN = ids("Stephen Curry", "Kevin Durant", "Giannis Antetokounmpo", "Nikola Jokic", "Luka Doncic");

const sync = (player?: TestPlayer | null) => POST(post("/api/pools/sync", {}, player));
const unlockedOf = async (id: string) =>
  (await profileOf<{ unlocked_pools: string[] }>(id, "unlocked_pools")).unlocked_pools;
const sorted = (xs: string[]) => [...xs].sort();

// ── Happy path ────────────────────────────────────────────────────────────────

test("a won game's roster unlocks the pools it earns: they're returned and stored", async () => {
  const player = await newSignedInPlayer();
  await savedGame(player.id, { won: true, seriesResult: "4-1", roster: LEGENDS });
  const expected = checkPoolUnlocks(LEGENDS, []);
  assert.ok(expected.includes("mvps"), "fixture: the legends earn the MVPs pool");
  const res = await sync(player);
  assert.equal(res.status, 200);
  assert.deepEqual(sorted((await res.json()).unlocked), sorted(expected));
  assert.deepEqual(sorted(await unlockedOf(player.id)), sorted(expected));
});

test("every won game counts: two different rosters unlock what either earns", async () => {
  const player = await newSignedInPlayer();
  await savedGame(player.id, { won: true, seriesResult: "4-1", roster: LEGENDS });
  await savedGame(player.id, { won: true, seriesResult: "4-3", roster: MODERN });
  const expected = sorted(Array.from(new Set([...checkPoolUnlocks(LEGENDS, []), ...checkPoolUnlocks(MODERN, [])])));
  assert.ok(expected.length > checkPoolUnlocks(LEGENDS, []).length, "fixture: the second roster adds a pool");
  assert.deepEqual(sorted((await (await sync(player)).json()).unlocked), expected);
  assert.deepEqual(sorted(await unlockedOf(player.id)), expected);
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a lost game unlocks nothing", async () => {
  const player = await newSignedInPlayer();
  await savedGame(player.id, { won: false, seriesResult: "4-1", roster: LEGENDS });
  assert.deepEqual(await (await sync(player)).json(), { unlocked: [] });
  assert.deepEqual(await unlockedOf(player.id), []);
});

test("pools already unlocked aren't returned again, and the ones held are kept", async () => {
  const player = await playerWithProfile({ unlocked_pools: ["mvps", "fan-favorites"] });
  await savedGame(player.id, { won: true, seriesResult: "4-0", roster: LEGENDS });
  const fresh = checkPoolUnlocks(LEGENDS, ["mvps", "fan-favorites"]);
  const { unlocked } = await (await sync(player)).json();
  assert.ok(!unlocked.includes("mvps"));
  assert.deepEqual(sorted(unlocked), sorted(fresh));
  assert.deepEqual(sorted(await unlockedOf(player.id)), sorted(["mvps", "fan-favorites", ...fresh]));
});

test("another player's wins don't unlock anything for the caller", async () => {
  const [player, other] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
  await savedGame(other.id, { won: true, seriesResult: "4-0", roster: LEGENDS });
  assert.deepEqual(await (await sync(player)).json(), { unlocked: [] });
  assert.deepEqual(await unlockedOf(player.id), []);
});

test("a caller with an expired or made-up token is refused (401)", async () => {
  assert.equal((await errorOf(await sync({ id: "x", token: "not-a-token" }))).status, 401);
});
