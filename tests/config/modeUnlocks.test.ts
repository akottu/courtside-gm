// Configuration: the mode ladder (src/domain/progression/modeUnlocks.ts) agrees
// with itself, the achievements and the modes the games table accepts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
import { MODE_UNLOCKS, REPLACED_MODES } from "@/domain/progression/modeUnlocks";

const BY_ID = new Map(MODE_UNLOCKS.map((m) => [m.id, m]));

test("Standard alone has nothing before it; every other mode opens from a mode on the ladder", () => {
  assert.deepEqual(
    MODE_UNLOCKS.filter((m) => m.after === null).map((m) => m.id),
    ["standard"],
  );
  for (const m of MODE_UNLOCKS) if (m.after) assert.ok(BY_ID.has(m.after), `${m.id} opens from ${m.after}`);
});

test("every mode can be reached from Standard (no loops)", () => {
  for (const m of MODE_UNLOCKS) {
    const seen = new Set<string>();
    let at: string | null = m.id;
    while (at && at !== "standard") {
      assert.ok(!seen.has(at), `${m.id} loops at ${at}`);
      seen.add(at);
      at = BY_ID.get(at)?.after ?? null;
    }
    assert.equal(at, "standard", m.id);
  }
});

test("every mode but Standard costs coins, never less than the mode it opens from", () => {
  for (const m of MODE_UNLOCKS.filter((x) => x.after)) {
    assert.ok(m.cost > 0, m.id);
    assert.ok(m.cost >= BY_ID.get(m.after!)!.cost, m.id);
  }
});

test("every mode opened by playing a mode with CPU games has its achievement (a replacement keeps the old mode's)", () => {
  const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
  for (const m of MODE_UNLOCKS.filter((x) => x.after && BY_ID.get(x.after)?.savedMode))
    assert.ok(ids.has(`mode-${REPLACED_MODES[m.id] ?? m.id}`), m.id);
});

test("every mode's CPU games are saved under a mode the games table accepts", () => {
  const sql = readFileSync(join(__dirname, "../../db/schema/02-games.sql"), "utf8");
  const check = /games_mode_valid check \(mode in \(([^)]*)\)/.exec(sql);
  assert.ok(check, "the games_mode_valid check is in db/schema/02-games.sql");
  const allowed = new Set(Array.from(check[1].matchAll(/'([^']+)'/g), (x) => x[1]));
  for (const m of MODE_UNLOCKS) if (m.savedMode) assert.ok(allowed.has(m.savedMode), `${m.id}: ${m.savedMode}`);
});
