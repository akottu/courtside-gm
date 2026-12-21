// What a card shows for a player's honours (src/domain/players/cardAccolades): a season version's awards that
// season as chips, with his career so far in a line under them; a player without a season, his career.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cardAccolades } from "@/domain/players/cardAccolades";

// ── Happy ───────────────────────────────────────────────────────────

test("a season version shows that season's awards, and his career so far under them", () => {
  const kareem1980 = {
    season: 1980,
    accolades: ["6x MVP", "2x Champion", "Finals MVP"],
    seasonAccolades: ["Champion", "MVP", "All-NBA 1st", "All-Defense 1st", "All-Star"],
  };
  assert.deepEqual(cardAccolades(kareem1980), {
    chips: ["Champion", "MVP", "All-NBA 1st", "All-Defense 1st", "All-Star"],
    byThen: "By 1980: 6x MVP · 2x Champion · Finals MVP",
  });
});

test("a player without a season shows his career as chips, with no line", () => {
  assert.deepEqual(cardAccolades({ accolades: ["Monstars captain"] }), { chips: ["Monstars captain"], byThen: null });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a season he won nothing shows no chips, only his career so far", () => {
  assert.deepEqual(cardAccolades({ season: 1975, accolades: ["3x MVP", "Champion"], seasonAccolades: [] }), {
    chips: [],
    byThen: "By 1975: 3x MVP · Champion",
  });
});

test("when his career so far is just this season, the line would repeat the chips: it's left out", () => {
  const klay2015 = {
    season: 2015,
    accolades: ["Champion", "All-NBA", "All-Star"],
    seasonAccolades: ["Champion", "All-NBA 3rd", "All-Star"],
  };
  assert.equal(cardAccolades(klay2015).byThen, null);
  // A count, or an honour from another season, keeps it.
  assert.ok(cardAccolades({ ...klay2015, accolades: ["2x All-Star"] }).byThen);
  assert.ok(cardAccolades({ ...klay2015, accolades: ["DPOY"] }).byThen);
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a season version missing its season awards (old data) shows no chips rather than failing", () => {
  assert.deepEqual(cardAccolades({ season: 2000, accolades: [] }), { chips: [], byThen: null });
});
