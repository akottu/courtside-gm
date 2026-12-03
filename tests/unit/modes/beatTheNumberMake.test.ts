// Making a Beat the Number puzzle (makeBeatPuzzle, isBeatId, practiceBeatId;
// src/domain/modes/beatTheNumber.ts): a market of fifteen priced players, a
// target team of five others, and par: the cheapest five that win.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BTN_MARKET,
  BTN_PAR_MAX,
  BTN_PAR_MIN,
  BTN_ROSTER,
  dailyBeatId,
  isBeatId,
  makeBeatPuzzle,
  playBeat,
  practiceBeatId,
} from "@/domain/modes/beatTheNumber";

const P = makeBeatPuzzle(dailyBeatId("2026-12-03"));

// ── Happy ────────────────────────────────────────────────────────────

test("a puzzle has fifteen on the market and a target of five others", () => {
  assert.equal(P.market.length, BTN_MARKET);
  const target = P.target.flatMap((e) => (e ? [e.player.id] : []));
  assert.equal(target.length, BTN_ROSTER);
  assert.ok(target.every((id) => !P.market.some((m) => m.player.id === id)));
});

test("par's team wins and costs par, inside the allowed range", () => {
  const r = playBeat(
    P,
    P.parPicks.map((p) => p.player.id),
  );
  assert.ok(r?.won);
  assert.equal(r?.cost, P.par);
  assert.ok(P.par >= BTN_PAR_MIN && P.par <= BTN_PAR_MAX);
});

test("a day's puzzle is the same every time it's made; another day's is different", () => {
  assert.deepEqual(makeBeatPuzzle(dailyBeatId("2026-12-03")), P);
  const other = makeBeatPuzzle(dailyBeatId("2026-12-04"));
  assert.notDeepEqual(
    other.market.map((m) => m.player.id),
    P.market.map((m) => m.player.id),
  );
});

test("practice ids are fresh puzzles", () => {
  const id = practiceBeatId(0.42);
  assert.ok(isBeatId(id, "2026-12-03"));
  assert.equal(makeBeatPuzzle(id).daily, false);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a future day's puzzle isn't one yet", () => {
  assert.equal(isBeatId(dailyBeatId("2026-12-04"), "2026-12-03"), false);
  assert.equal(isBeatId(dailyBeatId("2026-12-03"), "2026-12-03"), true);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("ids that aren't puzzles are refused", () => {
  for (const id of ["", "d~", "d~2026-13-40x", "x~AB", "x~abc", "y~2026-12-03", "d~2026-12-03~1"])
    assert.equal(isBeatId(id, "2026-12-31"), false, id);
});
