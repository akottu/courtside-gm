// Earning roster-condition pools from a winning roster (checkPoolUnlocks), as the server does after each
// won game. Rosters are real players from src/content/players.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import { POOL_CONDITIONS, checkPoolUnlocks } from "@/domain/progression/poolUnlocks";
import { poolEntries } from "@/domain/players/poolData";
import { PLAYERS, playerIds } from "../../helpers/progression";

const rosterPools = POOL_CONDITIONS.filter((c) => c.checkWin !== undefined);
const winCountPools = POOL_CONDITIONS.filter((c) => c.winsRequired !== undefined);
const lefties = new Set(poolEntries("left-handed").map((e) => e.playerId));
/** Players in a pool (any of their seasons), read from the pool itself. */
const inPool = (pool: string) => new Set(poolEntries(pool).map((e) => e.playerId));
const dynasty = inPool("dynasty");
const teamUsa = inPool("team-usa");
const isChampion = (p: { accolades: string[] }) => p.accolades.some((a) => /\bChampion\b/.test(a));

// ── Happy ────────────────────────────────────────────────────────────

test("winning with 2 lefties unlocks Left-Handed", () => {
  const two = playerIds(2, (p) => lefties.has(p.id));
  const others = playerIds(3, (p) => !lefties.has(p.id));
  assert.ok(checkPoolUnlocks([...two, ...others], []).includes("left-handed"));
});

test("winning with 3 Lakers unlocks Lakers Legends", () => {
  const lakers = playerIds(3, (p) => p.teams.includes("Lakers"));
  const others = playerIds(2, (p) => !p.teams.includes("Lakers"));
  assert.ok(checkPoolUnlocks([...lakers, ...others], []).includes("lakers-legends"));
});

test("winning with a Laker and a Celtic unlocks the Lakers vs Celtics pool", () => {
  const [laker] = playerIds(1, (p) => p.teams.includes("Lakers") && !p.teams.includes("Celtics"));
  const [celtic] = playerIds(1, (p) => p.teams.includes("Celtics") && !p.teams.includes("Lakers"));
  const neutral = playerIds(3, (p) => !p.teams.includes("Lakers") && !p.teams.includes("Celtics"));
  assert.ok(checkPoolUnlocks([laker, celtic, ...neutral], []).includes("lakers-vs-celtics"));
});

test("winning with a #23 unlocks Jersey #23", () => {
  const [wears23] = playerIds(1, (p) => p.number === 23);
  const others = playerIds(4, (p) => p.number !== 23);
  assert.ok(checkPoolUnlocks([wears23, ...others], []).includes("jersey-23"));
});

test("winning with 3 centers unlocks C Only", () => {
  const centers = playerIds(3, (p) => p.positions[0] === "C");
  const others = playerIds(2, (p) => p.positions[0] !== "C");
  assert.ok(checkPoolUnlocks([...centers, ...others], []).includes("c-only"));
});

test("winning with no champions unlocks No Rings", () => {
  const ringless = playerIds(5, (p) => !p.accolades.some((a) => a.includes("Champion")));
  assert.ok(checkPoolUnlocks(ringless, []).includes("no-rings"));
});

test("checkPoolUnlocks returns only roster-condition pools, each at most once", () => {
  const rosterIds = new Set(rosterPools.map((c) => c.poolId));
  for (let start = 0; start + 5 <= 50; start += 5) {
    const found = checkPoolUnlocks(
      PLAYERS.slice(start, start + 5).map((p) => p.id),
      [],
    );
    assert.equal(new Set(found).size, found.length);
    for (const id of found) assert.ok(rosterIds.has(id), `${id} is a roster-condition pool`);
  }
});

test(
  "winning with a roster of 2 shooting guards and a small forward unlocks Wings",
  { todo: "violations.md: Pool unlock details (wings checks SF only)" },
  () => {
    const sgs = playerIds(2, (p) => p.positions[0] === "SG");
    const [sf] = playerIds(1, (p) => p.positions[0] === "SF");
    const others = playerIds(2, (p) => p.positions[0] === "C");
    assert.ok(checkPoolUnlocks([...sgs, sf, ...others], []).includes("wings"));
  },
);

test("winning with 3 of the Dynasties pool's players unlocks Dynasties", () => {
  const three = playerIds(3, (p) => dynasty.has(p.id));
  const others = playerIds(2, (p) => !dynasty.has(p.id));
  assert.ok(checkPoolUnlocks([...three, ...others], []).includes("dynasty"));
});

test("winning with 3 of the Team USA pool's players unlocks Team USA", () => {
  const three = playerIds(3, (p) => teamUsa.has(p.id));
  const others = playerIds(2, (p) => !teamUsa.has(p.id));
  assert.ok(checkPoolUnlocks([...three, ...others], []).includes("team-usa"));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("winning with 1 lefty does not unlock Left-Handed", () => {
  const [one] = playerIds(1, (p) => lefties.has(p.id));
  const others = playerIds(4, (p) => !lefties.has(p.id));
  assert.ok(!checkPoolUnlocks([one, ...others], []).includes("left-handed"));
});

test("winning with 2 Lakers does not unlock Lakers Legends", () => {
  const lakers = playerIds(2, (p) => p.teams.includes("Lakers"));
  const others = playerIds(3, (p) => !p.teams.includes("Lakers"));
  assert.ok(!checkPoolUnlocks([...lakers, ...others], []).includes("lakers-legends"));
});

test("winning with two Lakers and no Celtic does not unlock the Lakers vs Celtics pool", () => {
  const lakers = playerIds(2, (p) => p.teams.includes("Lakers") && !p.teams.includes("Celtics"));
  const neutral = playerIds(3, (p) => !p.teams.includes("Lakers") && !p.teams.includes("Celtics"));
  assert.ok(!checkPoolUnlocks([...lakers, ...neutral], []).includes("lakers-vs-celtics"));
});

test("winning without a #23 does not unlock Jersey #23", () => {
  assert.ok(
    !checkPoolUnlocks(
      playerIds(5, (p) => p.number !== 23),
      [],
    ).includes("jersey-23"),
  );
});

test("winning with 2 centers does not unlock C Only", () => {
  const centers = playerIds(2, (p) => p.positions[0] === "C");
  const others = playerIds(3, (p) => p.positions[0] !== "C");
  assert.ok(!checkPoolUnlocks([...centers, ...others], []).includes("c-only"));
});

test("one champion on the roster keeps No Rings locked", () => {
  const [champ] = playerIds(1, isChampion);
  const ringless = playerIds(4, (p) => !p.accolades.some((a) => a.includes("Champion")));
  assert.ok(!checkPoolUnlocks([champ, ...ringless], []).includes("no-rings"));
});

test("a pool the player already earned is not returned again; the rest still are", () => {
  const roster = playerIds(5, (p) => lefties.has(p.id));
  const fresh = checkPoolUnlocks(roster, []);
  assert.ok(fresh.includes("left-handed"));
  assert.deepEqual(
    checkPoolUnlocks(roster, ["left-handed"]),
    fresh.filter((id) => id !== "left-handed"),
  );
  assert.deepEqual(checkPoolUnlocks(roster, fresh), []);
});

test("win-count pools are never unlocked by a roster check, even with the top-rated roster", () => {
  const best = [...PLAYERS]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5)
    .map((p) => p.id);
  const found = checkPoolUnlocks(best, []);
  assert.ok(found.length > 0, "the fixture roster earns something");
  for (const c of winCountPools) assert.ok(!found.includes(c.poolId), c.poolId);
});

test("winning with 2 Dynasties players, or 2 Team USA players, unlocks neither", () => {
  const two = playerIds(2, (p) => dynasty.has(p.id) && !teamUsa.has(p.id));
  const twoUsa = playerIds(2, (p) => teamUsa.has(p.id) && !dynasty.has(p.id));
  const neither = playerIds(1, (p) => !dynasty.has(p.id) && !teamUsa.has(p.id));
  const found = checkPoolUnlocks([...two, ...twoUsa, ...neither], []);
  assert.ok(!found.includes("dynasty") && !found.includes("team-usa"), found.join());
});

// ── Invalid input ────────────────────────────────────────────────────

test("player ids that aren't real players don't count toward a roster condition", () => {
  const lakers = playerIds(2, (p) => p.teams.includes("Lakers"));
  const found = checkPoolUnlocks([...lakers, -1, 0, 99_999_999], []);
  assert.ok(!found.includes("lakers-legends"));
});

test(
  "a roster with no real players unlocks nothing",
  { todo: "violations.md: An empty or all-unknown roster unlocks No Rings" },
  () => {
    assert.deepEqual(checkPoolUnlocks([], []), []);
    assert.deepEqual(checkPoolUnlocks([-1, -2, 99_999_999], []), []);
  },
);
