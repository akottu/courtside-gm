/**
 * Action: the results screen's draft report card (src/domain/recap/reportCard.ts): reportCard picks a GM label for
 * the draft by fixed rules, with its line, then the best buy, the biggest overpay and the money left.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { HistoryEntry } from "@/domain/draft/draft";
import { draftFacts, GM_LABELS, reportCard, type DraftFacts } from "@/domain/recap/reportCard";
import { duelDraft } from "@/domain/cpu/cpuArena";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { teamStrength } from "@/domain/simulation/simulation";
import { STARTING_BUDGET, type RosterEntry } from "@/domain/types";

let nextId = 1;
const player = (rating: number, name = `Player ${nextId}`) => ({ id: nextId++, name, rating }) as RosterEntry["player"];

/** One sale: who won it, both bids (null = passed) and what the winner paid. */
function sale(
  p: RosterEntry["player"],
  winner: "user" | "cpu",
  userBid: number | null,
  cpuBid: number | null,
): HistoryEntry {
  const paid = winner === "user" ? (userBid ?? 0) : (cpuBid ?? 0);
  return {
    player: p,
    userBid: userBid ?? 0,
    cpuBid: cpuBid ?? 0,
    userPassed: userBid === null,
    cpuPassed: cpuBid === null,
    winner,
    amountPaid: paid,
    tie: false,
    coinFlip: false,
    round: 0,
    autoAwarded: false,
  };
}

/** A draft from its sales: the user's five are the ones they won, at what they paid. */
function facts(sales: HistoryEntry[], over: Partial<DraftFacts> = {}): DraftFacts {
  const mine = sales
    .filter((s) => s.winner === "user")
    .map((s) => ({ player: s.player, paid: s.amountPaid }) as RosterEntry);
  const spent = mine.reduce((t, e) => t + e.paid, 0);
  const theirSpent = sales.filter((s) => s.winner === "cpu").reduce((t, s) => t + s.amountPaid, 0);
  return {
    mine,
    history: sales.map((s, i) => ({ ...s, round: i + 1 })),
    budget: 25,
    moneyLeft: 25 - spent,
    theirMoneyLeft: 25 - theirSpent,
    power: 85,
    theirPower: 85,
    chemistry: 0,
    ...over,
  };
}

/**
 * Five sales each way at fair prices, the best buy in the middle, one dearer player: a draft with nothing to single
 * out, so only the last label fits.
 */
function plainDraft(): HistoryEntry[] {
  return [
    sale(player(82), "user", 4, 2),
    sale(player(88), "cpu", null, 5),
    sale(player(81), "user", 3, 1),
    sale(player(85), "cpu", 2, 5),
    sale(player(86), "user", 9, 8),
    sale(player(87), "cpu", null, 4),
    sale(player(83), "user", 5, 3),
    sale(player(84), "cpu", 3, 4),
    sale(player(80), "user", 3, 1),
    sale(player(80), "cpu", 0, 2),
  ];
}

test("a draft with more power for half their money or less is The Heist, with its numbers in the line", () => {
  const sales = [
    sale(player(90), "user", 2, 1),
    sale(player(91), "cpu", 0, 9),
    sale(player(88), "user", 3, 2),
    sale(player(89), "cpu", 1, 8),
    sale(player(86), "user", 2, null),
    sale(player(80), "cpu", null, 6),
  ];
  const card = reportCard(facts(sales, { power: 88, theirPower: 86 }))!;
  assert.equal(card.label.id, "heist");
  assert.equal(card.line, "More power than theirs for $7. They spent $23.");
});

test("more power for well under their money, but over half of it, is a Bargain Hunter, not The Heist", () => {
  const sales = [
    sale(player(90), "user", 7, 6),
    sale(player(91), "cpu", 0, 10),
    sale(player(88), "user", 7, 6),
    sale(player(89), "cpu", 1, 10),
  ];
  const card = reportCard(facts(sales, { power: 88, theirPower: 86 }))!;
  assert.equal(card.label.id, "bargain-hunter");
  assert.equal(card.line, "Your five cost 30% less than theirs for more power.");
});

test("the same cheap draft without the power edge isn't The Heist", () => {
  const sales = [sale(player(90), "user", 2, 1), sale(player(91), "cpu", 0, 9), sale(player(88), "user", 3, 2)];
  assert.notEqual(reportCard(facts(sales, { power: 85, theirPower: 85 }))!.label.id, "heist");
});

test("a draft that earns several labels gets the first in the list: two thirds on one player is All-In, not Big Spender", () => {
  const sales = [
    sale(player(95, "Big Man"), "user", 18, 10),
    sale(player(80), "user", 1, 0),
    ...plainDraft().slice(1, 4),
  ];
  const card = reportCard(facts(sales))!;
  assert.equal(card.label.id, "all-in");
  assert.match(card.line, /% of the budget on Big Man\.$/);
  const bigSpender = GM_LABELS.findIndex((l) => l.id === "big-spender");
  assert.ok(GM_LABELS.findIndex((l) => l.id === "all-in") < bigSpender);
});

test("winning three players by exactly $1 over their bid is Sniper; a pass isn't a snipe", () => {
  const snipes = [sale(player(86), "user", 5, 4), sale(player(85), "user", 4, 3), sale(player(84), "user", 3, 2)];
  assert.equal(reportCard(facts([...snipes, sale(player(88), "cpu", 2, 6)]))!.label.id, "sniper");
  // $0 over a pass is the cheapest win there is, but nobody was outbid by a dollar.
  const passes = [
    sale(player(86), "user", 0, null),
    sale(player(85), "user", 0, null),
    sale(player(84), "user", 0, null),
  ];
  assert.notEqual(reportCard(facts([...passes, sale(player(88), "cpu", 2, 6)]))!.label.id, "sniper");
});

test("the three lines: the best buy for the money, the biggest overpay over what it took, and the money left", () => {
  const sales = [
    sale(player(92, "Steal Guy"), "user", 1, 0),
    sale(player(84, "Pricey Guy"), "user", 9, 4),
    sale(player(80, "Pass Guy"), "user", 3, null),
    sale(player(88), "cpu", 2, 6),
  ];
  const card = reportCard(facts(sales))!;
  assert.deepEqual(card.lines[0], { kind: "best-buy", lead: "Best buy", player: "Steal Guy", detail: "for $1, a 92" });
  assert.deepEqual(card.lines[1], {
    kind: "overpaid",
    lead: "Overpaid",
    player: "Pricey Guy",
    detail: "$9 when they bid $4",
  });
  assert.deepEqual(card.lines[2], { kind: "money-left", lead: "$12 left", detail: "on the table." });
});

test("an overpay over a pass says so; buys within a dollar of what it took are no overpays; $0 left says it all went to work", () => {
  const overPass = reportCard(facts([sale(player(84, "Lonely"), "user", 6, null), sale(player(88), "cpu", 2, 6)]))!;
  assert.deepEqual(overPass.lines[1], {
    kind: "overpaid",
    lead: "Overpaid",
    player: "Lonely",
    detail: "$6 when they passed",
  });
  const fair = reportCard(
    facts([sale(player(84), "user", 5, 4), sale(player(83), "user", 1, null)], { moneyLeft: 0 }),
  )!;
  assert.deepEqual(fair.lines[1], {
    kind: "overpaid",
    lead: "No overpays",
    detail: "every buy within a dollar of what it took",
  });
  assert.equal(fair.lines[2].detail, "on the table. Every dollar went to work.");
});

test("a draft that fits no other label is a Steady Hand, and the same draft always gets the same card", () => {
  const f = facts(plainDraft(), { power: 85.6, theirPower: 85, moneyLeft: 1 });
  const card = reportCard(f)!;
  assert.equal(card.label.id, "steady-hand");
  assert.deepEqual(reportCard(f), card);
});

test("no label, rule or line names the opponent's kind: the copy says they, theirs or your opponent", () => {
  const drafts = [
    facts(plainDraft()),
    facts(plainDraft(), { power: 92, theirPower: 85 }),
    facts(plainDraft(), { moneyLeft: 10 }),
  ];
  for (const l of GM_LABELS) assert.doesNotMatch(`${l.name} ${l.rule}`, /\bCPU\b/i, l.id);
  for (const f of drafts) {
    const card = reportCard(f)!;
    assert.doesNotMatch(JSON.stringify(card.lines) + card.line, /\bCPU\b/i);
  }
});

test("a draft where the user got nobody has no card", () => {
  assert.equal(reportCard(facts([sale(player(88), "cpu", null, 6)])), null);
});

test("draftFacts reads a finished draft: the user's players and prices, both sides' money left and power", () => {
  const draft = duelDraft("standard", "starter", "superstar", "report-card-facts", "modern-day");
  const f = draftFacts(draft, STARTING_BUDGET);
  assert.equal(f.mine.length, draft.userRoster.filter(Boolean).length);
  assert.equal(f.moneyLeft, draft.userBudget);
  assert.equal(f.theirMoneyLeft, draft.cpuBudget);
  assert.equal(f.chemistry, chemistryBoost(draft.userRoster, draft.category));
  assert.equal(f.power, teamStrength(draft.userRoster) + f.chemistry);
  assert.equal(f.theirPower, teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category));
  assert.equal(f.history, draft.history);
  assert.ok(reportCard(f), "a finished draft has a card");
});

test("draftFacts of a draft where the user got nobody has no players, and no card", () => {
  const draft = duelDraft("standard", "starter", "superstar", "report-card-facts", "modern-day");
  const f = draftFacts({ ...draft, userRoster: draft.userRoster.map(() => null) }, STARTING_BUDGET);
  assert.deepEqual(f.mine, []);
  assert.equal(reportCard(f), null);
});

test("draftFacts takes each side's power as the mode played it, when given (a tax off, a bonus on)", () => {
  const draft = duelDraft("standard", "starter", "superstar", "report-card-facts", "modern-day");
  const f = draftFacts(draft, STARTING_BUDGET, { user: 70.5, cpu: 99.5 });
  assert.equal(f.power, 70.5);
  assert.equal(f.theirPower, 99.5);
  assert.equal(f.moneyLeft, draft.userBudget, "the rest is read from the draft as before");
});
