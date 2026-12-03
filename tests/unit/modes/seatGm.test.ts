/** seatGm: seats drafted players as a 13-man Full GM roster: best five starting in position, bench by rating. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { gmPenalty, seatGm } from "@/domain/modes/fullGm";
import { gmTeam, madeUpPlayer } from "../../helpers/draft";

test("thirteen players fill all 13 slots, each once, with the five best starting in position", () => {
  const players = gmTeam(85).map((e) => e!.player);
  const seated = seatGm([...players].reverse());
  assert.equal(seated.length, 13);
  assert.equal(new Set(seated.map((e) => e!.player.id)).size, 13);
  for (let slot = 0; slot < 5; slot++) {
    assert.equal(seated[slot]!.player.rating, 85);
    assert.equal(gmPenalty(seated[slot]!.player.positions, slot), 0);
  }
});

test("the bench is ordered best first", () => {
  const starters = ["PG", "SG", "SF", "PF", "C"].map((p) => madeUpPlayer(90, [p]));
  const bench = [61, 75, 68, 70, 64, 72, 66, 73].map((r) => madeUpPlayer(r, ["SF"]));
  const ratings = seatGm([...bench, ...starters])
    .slice(5)
    .map((e) => e!.player.rating);
  assert.deepEqual(ratings, [75, 73, 72, 70, 68, 66, 64, 61]);
});

test("five or fewer players all start at their natural spots and the bench stays empty", () => {
  const players = ["C", "SF", "PG", "PF", "SG"].map((pos) => madeUpPlayer(80, [pos]));
  const seated = seatGm(players);
  assert.equal(seated.length, 13);
  for (let slot = 0; slot < 5; slot++) assert.equal(gmPenalty(seated[slot]!.player.positions, slot), 0);
  assert.ok(seated.slice(5).every((e) => e === null));
});

test("two players are both seated and the other 11 slots are empty", () => {
  const seated = seatGm([madeUpPlayer(80, ["C"]), madeUpPlayer(80, ["PG"])]);
  assert.equal(seated.filter(Boolean).length, 2);
});

test("no players give 13 empty slots", () => {
  assert.deepEqual(seatGm([]), Array(13).fill(null));
});

test("a 14th player doesn't fit: the lowest-rated one is left off", () => {
  const players = gmTeam(85).map((e) => e!.player);
  const extra = madeUpPlayer(50, ["SF"]);
  const seated = seatGm([...players, extra]);
  assert.equal(seated.length, 13);
  assert.ok(!seated.some((e) => e?.player.id === extra.id));
});
