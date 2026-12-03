// What a Mystery hint reveals about the hidden player (revealHint, revealAll,
// hintsBought and isHintType in src/domain/modes/mystery.ts). The server
// checks a requested hint with isHintType and answers with revealHint.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  HINT_TYPES,
  hintsBought,
  isHintType,
  revealAll,
  revealHint,
  type HintType,
  type RevealedHints,
} from "@/domain/modes/mystery";
import { getTier } from "@/domain/players/tiers";
import { POOL } from "../../helpers/cpu";

// ── Happy ───────────────────────────────────────────────────────────

test("each hint reveals its one fact about the hidden player (tier and rating also the tier color and number)", () => {
  for (const p of POOL.slice(0, 40)) {
    const tier = getTier(p.rating);
    assert.deepEqual(revealHint(p, "position"), { position: p.positions[0] });
    assert.deepEqual(revealHint(p, "era"), { era: p.era });
    assert.deepEqual(revealHint(p, "team"), { team: p.teams[0] });
    assert.deepEqual(revealHint(p, "tier"), { tier: tier.name, tierColor: tier.color, number: p.number });
    assert.deepEqual(revealHint(p, "rating"), {
      rating: p.rating,
      tier: tier.name,
      tierColor: tier.color,
      number: p.number,
    });
  }
});

test("the revealed facts combine every hint bought and leave out the ones not bought", () => {
  const p = POOL[0];
  const r = revealAll(p, { position: true, team: true, rating: true, era: false });
  assert.equal(r.position, p.positions[0]);
  assert.equal(r.team, p.teams[0]);
  assert.equal(r.rating, p.rating);
  assert.equal(r.tier, getTier(p.rating).name);
  assert.equal(r.era, undefined);
});

test("a hint whose fact is already revealed counts as bought, so the rating covers the tier", () => {
  const p = POOL[0];
  for (const h of HINT_TYPES) assert.equal(hintsBought(revealHint(p, h))[h], true, h);
  assert.deepEqual(hintsBought(revealAll(p, { rating: true })), {
    position: false,
    era: false,
    team: false,
    tier: true,
    rating: true,
  });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("no hints bought (or every one set to false) reveals nothing and counts nothing as bought", () => {
  const p = POOL[0];
  assert.deepEqual(revealAll(p, {}), {});
  assert.deepEqual(revealAll(p, { position: false, era: false, team: false, tier: false, rating: false }), {});
  assert.deepEqual(hintsBought({}), { position: false, era: false, team: false, tier: false, rating: false });
});

test("knowing the tier doesn't count as having bought the exact rating", () => {
  assert.equal(hintsBought(revealAll(POOL[0], { tier: true })).rating, false);
});

// ── Invalid input ───────────────────────────────────────────────────

test("only the five hint names are hints: wrong case, spaces, other words and non-strings are refused", () => {
  for (const h of ["position", "era", "team", "tier", "rating"]) assert.equal(isHintType(h), true, h);
  for (const bad of ["rating ", "Rating", "name", "", null, undefined, 3, {}, ["tier"]]) {
    assert.equal(isHintType(bad), false, JSON.stringify(bad));
  }
});

test("a hint name that isn't a hint reveals nothing", () => {
  const p = POOL[0];
  assert.deepEqual(revealHint(p, "name" as HintType) ?? {}, {});
  assert.deepEqual(revealAll(p, { name: true, salary: true } as Partial<Record<HintType, boolean>>), {});
});

test("facts that aren't hints in the revealed object don't count as hints bought", () => {
  assert.deepEqual(hintsBought({ name: "LeBron James", salary: 40 } as RevealedHints), {
    position: false,
    era: false,
    team: false,
    tier: false,
    rating: false,
  });
});
