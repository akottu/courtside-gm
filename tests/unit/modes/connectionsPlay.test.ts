// Playing Connections (judgeGuess, playConnections, connectionsShare;
// src/domain/modes/connections.ts): four of a group solve it, three is "one
// away", four mistakes end it; repeats and malformed guesses don't count.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONNECTION_MISTAKES,
  connectionsShare,
  judgeGuess,
  makeConnections,
  playConnections,
} from "@/domain/modes/connections";

const P = makeConnections("connections-test-play");
const [g0, g1, g2, g3] = P.groups;
/** Three of one group and one of another: one away. */
const oneAway = [...g0.players.slice(0, 3), g1.players[0]];
/** Two and two: not close. */
const twoTwo = [...g0.players.slice(0, 2), ...g1.players.slice(0, 2)];

// ── Happy ────────────────────────────────────────────────────────────

test("four players of one group, in any order, solve it", () => {
  const v = judgeGuess(P, [...g2.players].reverse());
  assert.ok(v.right && v.group === g2);
});

test("all four groups solved wins, mistakes counted", () => {
  const r = playConnections(P, [oneAway, g0.players, g1.players, g2.players, g3.players]);
  assert.equal(r.solved.length, 4);
  assert.equal(r.mistakes, 1);
  assert.ok(r.won && r.over);
});

test("the share line has a row per counted guess, colored by each player's group", () => {
  const r = playConnections(P, [oneAway, g0.players]);
  const line = connectionsShare(P, r.tries, "2027-02-01");
  assert.equal(line, "Courtside GM · Connections · 2027-02-01\n🟨🟨🟨🟩\n🟨🟨🟨🟨");
  assert.ok(!connectionsShare(P, r.tries, null).includes("2027"));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("three of a group is one away; two and two isn't", () => {
  assert.deepEqual(judgeGuess(P, oneAway), { right: false, oneAway: true });
  assert.deepEqual(judgeGuess(P, twoTwo), { right: false, oneAway: false });
});

test("four mistakes end it, and guesses after that don't count", () => {
  const wrong = [
    oneAway,
    twoTwo,
    [...g2.players.slice(0, 3), g3.players[0]],
    [...g3.players.slice(0, 3), g0.players[3]],
  ];
  const r = playConnections(P, [...wrong, g0.players]);
  assert.equal(r.mistakes, CONNECTION_MISTAKES);
  assert.ok(r.over && !r.won);
  assert.equal(r.solved.length, 0);
});

test("the same wrong guess twice is only one mistake", () => {
  assert.equal(playConnections(P, [oneAway, [...oneAway].reverse()]).mistakes, 1);
});

test("a guess with an already-solved player doesn't count", () => {
  const r = playConnections(P, [g0.players, [g0.players[0], ...g1.players.slice(0, 3)]]);
  assert.equal(r.mistakes, 0);
  assert.equal(r.tries.length, 1);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("three players, a repeated player, or someone not in the puzzle doesn't count", () => {
  const r = playConnections(P, [
    g0.players.slice(0, 3),
    [g0.players[0], g0.players[0], g0.players[1], g0.players[2]],
    [...g0.players.slice(0, 3), 999_999],
  ]);
  assert.equal(r.tries.length, 0);
  assert.equal(r.mistakes, 0);
});
