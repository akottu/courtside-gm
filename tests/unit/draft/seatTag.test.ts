// What a seat card's rating plate says about a player in its bottom-left corner (seatTag,
// src/domain/draft/seatTag.ts): the mode's own tag first, a coin flip or a free player otherwise.
import assert from "node:assert/strict";
import { test } from "node:test";
import { seatTag } from "@/domain/draft/seatTag";
import type { DraftState, HistoryEntry } from "@/domain/draft/draft";
import { entry, finishedDraft, madeUpPlayer, rosterOf } from "../../helpers/draft";
import type { Player, Roster, Side } from "@/domain/types";

const a = madeUpPlayer(80, ["PG"]);
const b = madeUpPlayer(84, ["SG"]);
const c = madeUpPlayer(76, ["SF"]);

/** A history entry for `player` going to `winner` for `paid`. */
function sale(player: Player, winner: Side | null, paid = 5, more: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    player,
    userBid: paid,
    cpuBid: 0,
    userPassed: false,
    cpuPassed: false,
    winner,
    amountPaid: paid,
    tie: false,
    coinFlip: false,
    round: 1,
    autoAwarded: false,
    ...more,
  };
}

function state(user: Roster, history: HistoryEntry[], more: Partial<DraftState> = {}): DraftState {
  return { ...finishedDraft(user, rosterOf([null])), history, ...more };
}

test("an open seat, or a player the mode has nothing to say about, gets no tag", () => {
  const roster = rosterOf([a, null]);
  const s = state(roster, [sale(a, "user")]);

  assert.equal(seatTag(s, "user", roster, 0), null);
  assert.equal(seatTag(s, "user", roster, 1), null);
});

test("a player won on a coin flip or handed over free says so", () => {
  const roster = rosterOf([a, b]);
  const s = state(roster, [
    sale(a, "user", 3, { coinFlip: true, tie: true }),
    sale(b, "user", 0, { autoAwarded: true }),
  ]);

  assert.deepEqual(seatTag(s, "user", roster, 0), { kind: "coin-flip" });
  assert.deepEqual(seatTag(s, "user", roster, 1), { kind: "free" });
});

test("X-Factor shows his trait, good or bad, ahead of how he was won", () => {
  const roster = rosterOf([a, b]);
  const s = state(roster, [sale(a, "user", 3, { coinFlip: true })], {
    xfactor: { traits: { [a.id]: { id: "hot-hand", chance: 30 }, [b.id]: { id: "crashing-out", chance: 20 } } },
  });

  assert.deepEqual(seatTag(s, "user", roster, 0), { kind: "trait", trait: "hot-hand", buff: true });
  assert.deepEqual(seatTag(s, "user", roster, 1), { kind: "trait", trait: "crashing-out", buff: false });
});

test("Stock Market shows how far he's moved since he was bought, and nothing while he hasn't", () => {
  const risen = { ...a, rating: 85 };
  const roster = rosterOf([risen, b]);
  const s = state(roster, [sale(a, "user"), sale(b, "user")], { market: {} as DraftState["market"] });

  assert.deepEqual(seatTag(s, "user", roster, 0), { kind: "market", change: 5 });
  assert.equal(seatTag(s, "user", roster, 1), null);
});

test("a stolen player, the one handed over in a pair, a hinted one and a nominated one", () => {
  const roster = rosterOf([a, b, c, madeUpPlayer(70, ["C"])]);
  const d = roster[3]!.player;
  const s = state(roster, [
    sale(a, "cpu", 6, { stolen: { by: "user", price: 6 } }),
    // The pair's sale is under its stand-in; the CPU won it, so you were handed the worse one.
    sale(madeUpPlayer(50, ["SG"]), "cpu", 4, { given: { better: madeUpPlayer(90, ["SG"]), worse: b } }),
    sale(c, "user", 4, { hinted: ["user"] }),
    sale(d, "user", 2, { nominatedBy: "user" }),
  ]);

  assert.deepEqual(seatTag(s, "user", roster, 0), { kind: "stolen" });
  assert.deepEqual(seatTag(s, "user", roster, 1), { kind: "handed" });
  assert.deepEqual(seatTag(s, "user", roster, 2), { kind: "hinted" });
  assert.deepEqual(seatTag(s, "user", roster, 3), { kind: "nominated" });
});

test("the other side's hints and nominations don't mark your player", () => {
  const roster = rosterOf([a, b]);
  const s = state(roster, [sale(a, "user", 4, { hinted: ["cpu"] }), sale(b, "user", 4, { nominatedBy: "cpu" })]);

  assert.equal(seatTag(s, "user", roster, 0), null);
  assert.equal(seatTag(s, "user", roster, 1), null);
});

test("Luxury Tax marks only the signings made past the soft cap", () => {
  const roster = rosterOf([a, b, c]);
  const s = state(roster, [sale(a, "user", 20), sale(b, "user", 5), sale(c, "user", 3)], { luxuryTax: true });

  assert.equal(seatTag(s, "user", roster, 0), null, "$20 spent");
  assert.equal(seatTag(s, "user", roster, 1), null, "$25: at the cap, not past it");
  assert.deepEqual(seatTag(s, "user", roster, 2), { kind: "taxed" });
});

test("Falling Price marks a player grabbed once his price had halved", () => {
  const roster = rosterOf([a, b]);
  // Both sides start at $25, so each opens at $15: $7 is under half, $9 isn't.
  const s = state(roster, [sale(a, "user", 7), sale(b, "cpu", 9)], { mode: "falling-price" });
  const theirs = rosterOf([b]);

  assert.deepEqual(seatTag(s, "user", roster, 0), { kind: "waited" });
  assert.equal(seatTag(s, "cpu", theirs, 0), null);
});

test("Package Deal numbers each pair, and both halves of a pair get the same number", () => {
  const roster = rosterOf([a, b, c]);
  const s = state(roster, [], { packages: { 1001: [a, c], 1002: [b, madeUpPlayer(60, ["C"])] } });

  assert.deepEqual(seatTag(s, "user", roster, 0), { kind: "pair", pair: 0 });
  assert.deepEqual(seatTag(s, "user", roster, 1), { kind: "pair", pair: 1 });
  assert.deepEqual(seatTag(s, "user", roster, 2), { kind: "pair", pair: 0 });
});

test("One-Man Show crowns the best player alone", () => {
  const roster = rosterOf([a, b, c]);
  const s = state(roster, [], { oneManShow: true });

  assert.deepEqual(seatTag(s, "user", roster, 1), { kind: "star" });
  assert.equal(seatTag(s, "user", roster, 0), null);
});

test("Locker Room shows trouble first: one of too many stars", () => {
  const stars = [97, 96, 95, 95].map((r, i) => madeUpPlayer(r, [["PG", "SG", "SF", "PF"][i]]));
  const roster = rosterOf(stars);
  const s = state(roster, [], { lockerRoom: true });

  assert.deepEqual(seatTag(s, "user", roster, 0), { kind: "locker", bonus: "cooks" });
});

test("the page's own facts: Rescue Job's signed players, and Survivor's best player on your side only", () => {
  const roster = rosterOf([a, b]);
  const s = state(roster, []);

  assert.deepEqual(seatTag(s, "user", roster, 0, { signedBefore: new Set([a.id]) }), { kind: "signed-before" });
  assert.deepEqual(seatTag(s, "user", roster, 1, { retiring: true }), { kind: "retiring" });
  assert.equal(seatTag(s, "cpu", roster, 1, { retiring: true }), null);
  assert.equal(seatTag(s, "user", [entry(a)], 5), null, "a seat past the roster's end");
});
