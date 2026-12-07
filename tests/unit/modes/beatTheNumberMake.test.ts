// Making a Beat the Number puzzle (makeBeatPuzzle, isBeatId, practiceBeatId;
// src/domain/modes/beatTheNumber.ts): a market of fifteen priced players, a
// target team of five others, the best score (the cheapest five that win) and
// par, a quarter above it from Dec 8 (parFor).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BTN_MARKET,
  BTN_PAR_MARGIN_FROM,
  BTN_PAR_MAX,
  BTN_PAR_MIN,
  BTN_ROSTER,
  dailyBeatId,
  isBeatId,
  makeBeatPuzzle,
  parFor,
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

test("the best team wins at the best score, inside the allowed range", () => {
  const r = playBeat(
    P,
    P.bestPicks.map((p) => p.player.id),
  );
  assert.ok(r?.won);
  assert.equal(r?.cost, P.best);
  assert.ok(P.best >= BTN_PAR_MIN && P.best <= BTN_PAR_MAX);
});

test("from Dec 8, par is a quarter above the best score, so the best team is a birdie or better", () => {
  for (const id of [dailyBeatId(BTN_PAR_MARGIN_FROM), practiceBeatId(0.42)]) {
    const p = makeBeatPuzzle(id);
    assert.equal(p.par, p.best + Math.round(p.best / 4), id);
    const r = playBeat(
      p,
      p.bestPicks.map((x) => x.player.id),
    );
    assert.ok(r?.won && r.toPar !== null && r.toPar < 0, id);
  }
  assert.equal(parFor(20, "d~2026-12-08"), 25);
  assert.equal(parFor(13, "x~abc123"), 16);
});

test("days before Dec 8 keep par at the best score, as their boards were scored", () => {
  assert.equal(P.par, P.best);
  assert.equal(parFor(20, "d~2026-12-07"), 20);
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
