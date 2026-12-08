// A Snake Draft pick in a head-to-head match (nominatePatch and autoNominatePatch,
// src/domain/pvp/pvpEngine.ts): the pick is a whole move, so the turn moves on,
// nobody's money plays the picks out for them, and the last pick plays the series.
import assert from "node:assert/strict";
import { test } from "node:test";
import { autoNominatePatch, MatchRuleError, nominatePatch } from "@/domain/pvp/pvpEngine";
import type { MatchRow } from "@/domain/pvp/pvp";
import { apply, GUEST, HOST } from "../../helpers/pvp";
import { modeMatch } from "../../helpers/corePvp";

const refused = (f: () => unknown, message: string) =>
  assert.throws(f, (e: unknown) => e instanceof MatchRuleError && e.message === message);

/** A joined Snake Draft match with the host on the clock (the coin flip overridden). */
function snakeMatch(seed: string): MatchRow {
  const m = modeMatch(seed, "snake-draft");
  const s = m.state!;
  return {
    ...m,
    state: {
      ...s,
      nomination: { ...s.nomination!, next: "user" },
      snake: { order: ["user", "cpu", "cpu", "user", "user", "cpu", "cpu", "user", "user", "cpu"] },
    },
  };
}

const idOf = (side: "user" | "cpu") => (side === "user" ? HOST : GUEST);

// ── Happy ───────────────────────────────────────────────────────────

test("the host's pick is his at once, the turn moves on and the guest picks next", () => {
  const m = snakeMatch("snake-h2h-pick");
  const pick = m.state!.queue[2];

  const patch = nominatePatch(m, HOST, pick.id);

  assert.equal(patch.turn, m.turn + 1);
  assert.equal(patch.state!.phase, "nominating");
  assert.equal(patch.state!.nomination!.next, "cpu");
  assert.ok(patch.state!.userRoster.some((e) => e?.player.id === pick.id));
});

test("with no money on either side the picks aren't played out for them", () => {
  const m = snakeMatch("snake-h2h-idle");
  assert.deepEqual([m.state!.userBudget, m.state!.cpuBudget], [0, 0]);

  const next = apply(m, nominatePatch(m, HOST, m.state!.queue[0].id));

  assert.equal(next.state!.history.length, 1, "only the pick that was made");
});

test("the last pick ends the match: done, with the series played", () => {
  let m = snakeMatch("snake-h2h-last");
  while (m.status === "active") {
    const side = m.state!.nomination!.next;
    m = apply(m, nominatePatch(m, idOf(side), m.state!.queue[0].id));
  }
  assert.equal(m.status, "done");
  assert.equal(m.state!.phase, "done");
  assert.ok(m.series && m.series.games.length >= 4);
});

test("out of time, the best player left is picked for whoever was on the clock", () => {
  const m = snakeMatch("snake-h2h-timeout");
  const best = [...m.state!.queue].sort((a, b) => b.rating - a.rating)[0];

  const patch = autoNominatePatch(m);

  assert.equal(patch.turn, m.turn + 1);
  assert.ok(patch.state!.userRoster.some((e) => e?.player.id === best.id));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the GM who isn't on the clock is refused", () => {
  const m = snakeMatch("snake-h2h-wrong");
  refused(() => nominatePatch(m, GUEST, m.state!.queue[0].id), "It's the other GM's pick.");
});

// ── Invalid input ───────────────────────────────────────────────────

test("a player who's already been picked is refused", () => {
  const m = snakeMatch("snake-h2h-taken");
  const first = m.state!.queue[0];
  const next = apply(m, nominatePatch(m, HOST, first.id));
  refused(() => nominatePatch(next, GUEST, first.id), "That player's not on the board.");
});
