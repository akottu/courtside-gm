/**
 * Action: last week's Featured Games are picked (src/domain/progression/featuredGames.ts): both sides' saved rows
 * pair into one game, games no real person played are left out, and the closest series, the biggest upset and the
 * strongest teams are each a different game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { featuredWeek, h2hGames, pickFeaturedGames, type H2hRow } from "@/domain/progression/featuredGames";

const BOT = "bot-1";
const isBot = (id: string) => id.startsWith("bot-");
const NAMES: Record<string, string> = { ann: "ann", ben: "ben", cat: "cat", dan: "dan", [BOT]: "marcusr" };
const nameOf = (id: string) => NAMES[id];

/** Both sides' rows of one game: `a` beat `b`, with these scores (a's first), team powers and a's rating gain. */
function game(
  at: string,
  a: string,
  b: string,
  scores: [number, number][],
  opts: { powers?: [number, number]; gain?: number | null } = {},
): H2hRow[] {
  const [pa, pb] = opts.powers ?? [85, 85];
  const wins = scores.filter(([x, y]) => x > y).length;
  const result = `${wins}-${scores.length - wins}`;
  const gain = opts.gain === undefined ? 10 : opts.gain;
  const base = { playedAt: at, seriesResult: result, mode: "standard", category: "clutch" };
  return [
    {
      ...base,
      id: `${at}-${a}`,
      userId: a,
      opponentName: NAMES[b],
      userWon: true,
      scores: scores.map(([u, o]) => ({ user: u, opp: o })),
      userPower: pa,
      oppPower: pb,
      ratingChange: gain,
    },
    {
      ...base,
      id: `${at}-${b}`,
      userId: b,
      opponentName: NAMES[a],
      userWon: false,
      scores: scores.map(([u, o]) => ({ user: o, opp: u })),
      userPower: pb,
      oppPower: pa,
      ratingChange: gain === null ? null : -gain,
    },
  ];
}

const sweep: [number, number][] = [
  [130, 110],
  [128, 108],
  [125, 105],
  [120, 100],
];
const seven: [number, number][] = [
  [100, 101],
  [101, 100],
  [100, 101],
  [101, 100],
  [100, 101],
  [101, 100],
  [102, 100],
];

// ── Happy path ────────────────────────────────────────────────────────────────

test("both sides' rows make one game, named from each side and linked to the winner's row", () => {
  const [g] = h2hGames(game("t1", "ann", "ben", seven), nameOf, isBot);
  assert.deepEqual(
    [g.winner.name, g.loser.name, g.seriesResult, g.games, g.margin, g.gameId, g.people],
    ["ann", "ben", "4-3", 7, 8, "t1-ann", ["ann", "ben"]],
  );
});

test("each kind picks its own game: the Game 7, the biggest rating gain, the best teams", () => {
  const games = h2hGames(
    [
      ...game("t1", "ann", "ben", seven, { gain: 5 }),
      ...game("t2", "cat", "dan", sweep, { gain: 60 }),
      ...game("t3", "ben", "cat", sweep, { powers: [97, 95], gain: 8 }),
    ],
    nameOf,
    isBot,
  );
  assert.deepEqual(
    pickFeaturedGames(games).map((p) => [p.kind, p.gameId]),
    [
      ["closest", "t1-ann"],
      ["upset", "t2-cat"],
      ["strongest", "t3-ben"],
    ],
  );
});

test("a person against a bot counts, links the person's row, and pays only the person", () => {
  const [g] = h2hGames(game("t1", BOT, "ann", seven), nameOf, isBot);
  assert.deepEqual([g.winner.name, g.gameId, g.people], ["marcusr", "t1-ann", ["ann"]]);
});

test("the featured week is last week, Monday to Monday Eastern, wherever the clock runs", () => {
  // Sunday evening, December 27: the week of December 14 to 21.
  const w = featuredWeek(new Date("2026-12-27T21:00:00-05:00"));
  assert.deepEqual(
    [w.ref, w.from.toISOString(), w.to.toISOString()],
    ["2026-12-14", "2026-12-14T05:00:00.000Z", "2026-12-21T05:00:00.000Z"],
  );
  // Monday just after midnight Eastern: the week that just closed.
  assert.equal(featuredWeek(new Date("2026-12-28T00:05:00-05:00")).ref, "2026-12-21");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a game only bots played is never featured", () => {
  const bots = game("t1", BOT, "bot-2", seven);
  assert.deepEqual(h2hGames(bots, nameOf, isBot), []);
});

test("one game can't fill two kinds: with a single game, only the closest series is picked", () => {
  const picks = pickFeaturedGames(h2hGames(game("t1", "ann", "ben", seven), nameOf, isBot));
  assert.deepEqual(
    picks.map((p) => p.kind),
    ["closest"],
  );
});

test("an unrated game is never the biggest upset", () => {
  const games = h2hGames(
    [...game("t1", "ann", "ben", seven), ...game("t2", "cat", "dan", sweep, { gain: null })],
    nameOf,
    isBot,
  );
  assert.deepEqual(
    pickFeaturedGames(games).map((p) => [p.kind, p.gameId]),
    [
      ["closest", "t1-ann"],
      ["strongest", "t2-cat"],
    ],
  );
});

test("no games, no featured games", () => {
  assert.deepEqual(pickFeaturedGames([]), []);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("rows that can't be told apart (three saved at one instant, or two winners) are skipped", () => {
  const two = game("t1", "ann", "ben", seven);
  const three = [...two, { ...two[0], id: "t1-cat", userId: "cat" }];
  assert.deepEqual(h2hGames(three, nameOf, isBot), []);
  const twoWinners = [two[0], { ...two[1], userWon: true }];
  assert.deepEqual(h2hGames(twoWinners, nameOf, isBot), []);
});

test("a game with only one side's row still counts, named from that row", () => {
  const [g] = h2hGames([game("t1", "ann", "ben", seven)[1]], nameOf, isBot);
  assert.deepEqual([g.winner.name, g.winner.userId, g.loser.name, g.people], ["ann", null, "ben", ["ben"]]);
});
