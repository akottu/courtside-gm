// Which seat a player has in a head-to-head match (sideOf, src/domain/pvp/pvp.ts):
// the host plays the stored "user" side, the guest the "cpu" side. Every move
// the server accepts starts with it. Every caller passes a signed-in user's id
// (a string); a null id would match a waiting match's empty guest seat.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sideOf } from "@/domain/pvp/pvp";
import { activeMatch, GUEST, HOST, newMatch } from "../../helpers/pvp";

test("the host plays the user side and the guest the cpu side", () => {
  const m = activeMatch("side-of");

  assert.equal(sideOf(m, HOST), "user");
  assert.equal(sideOf(m, GUEST), "cpu");
});

test("someone else has no seat", () => {
  assert.equal(sideOf(activeMatch("side-of-stranger"), "stranger"), null);
});

test("before anyone joins, an empty id doesn't match the empty guest seat", () => {
  const waiting = newMatch("side-of-waiting");

  assert.equal(sideOf(waiting, ""), null);
});
