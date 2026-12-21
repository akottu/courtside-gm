// Locker Room's bonuses (src/domain/modes/lockerRoom): what a roster earns for what its players share, what too
// many stars cost, what a player up would add, and each side's adjustment (its bonuses, less the other's anchor).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LOCKER,
  lockerRoomAdjust,
  lockerRoomBonuses,
  lockerRoomGain,
  lockerRoomSeatAdjustments,
  ownBonus,
  anchorPenalty,
} from "@/domain/modes/lockerRoom";
import { entry, madeUpPlayer, rosterOf } from "../../helpers/draft";
import type { Player, Roster } from "@/domain/types";

const ids = (r: Roster, category = "all-decades") => lockerRoomBonuses(r, category).map((b) => b.id);
/** A made-up player with these extras (an id from the duo lists, an era, accolades, teams, a season). */
const p = (over: Partial<Player>, rating = 80, pos = "SF"): Player => ({ ...madeUpPlayer(rating, [pos]), ...over });

// ── Happy ───────────────────────────────────────────────────────────

test("a famous duo and rivals turned teammates each add their bonus", () => {
  const roster = rosterOf([p({ id: 1 }), p({ id: 28 }), p({ id: 6 }), p({ id: 7 }), null]);
  const b = lockerRoomBonuses(roster, "all-decades");
  assert.ok(b.some((x) => x.id === "duo:1-28" && x.power === LOCKER.DUO));
  assert.ok(b.some((x) => x.id === "rivals:6-7" && x.power === LOCKER.RIVALS));
});

test("two season versions from the same team's same season are worth more than two who shared a franchise", () => {
  const a = p({ teams: ["Heat", "Cavaliers"], season: 2013, era: "2010s" });
  const b = p({ teams: ["Heat"], season: 2013, era: "2010s" });
  const c = p({ teams: ["Suns", "Lakers"], era: "1990s-2000s" });
  const d = p({ teams: ["Mavericks", "Lakers"], era: "2000s-2010s" });
  const b1 = lockerRoomBonuses(rosterOf([a, b, null, null, null]));
  assert.deepEqual(
    b1.map((x) => x.power),
    [LOCKER.SAME_SEASON],
  );
  const b2 = lockerRoomBonuses(rosterOf([c, d, null, null, null]));
  assert.deepEqual(
    b2.map((x) => [x.label, x.power]),
    [[`Lakers in the same era: ${c.name} & ${d.name}`, LOCKER.TEAMMATES]],
  );
});

test("a full five earns the era squad, true five, ring culture, clutch and anchor", () => {
  const five = ["PG", "SG", "SF", "PF", "C"].map((pos, i) =>
    p({ era: "1990s", accolades: i < 3 ? ["2x Champion"] : i === 3 ? ["Finals MVP"] : ["DPOY"] }, 80, pos),
  );
  assert.deepEqual(ids(rosterOf(five)).sort(), ["anchor", "clutch", "era", "rings", "true-five"]);
});

test("a player rated 85+ won for $3 or less is a bargain; a free one handed over isn't", () => {
  const star = p({}, 88);
  assert.ok(ids([entry(star, 3), null, null, null, null]).includes(`bargain:${star.id}`));
  assert.ok(!ids([entry(star, 4), null, null, null, null]).includes(`bargain:${star.id}`));
  assert.ok(!ids([{ ...entry(star, 0), auto: true }, null, null, null, null]).includes(`bargain:${star.id}`));
});

test("what a player up would add: the duo he'd complete, and the power it's worth", () => {
  const roster = rosterOf([p({ id: 1 }, 80, "SG"), null, null, null, null]);
  const gain = lockerRoomGain(roster, p({ id: 28 }, 80, "SF"), "all-decades");
  assert.deepEqual(
    gain.added.map((b) => b.id),
    ["duo:1-28"],
  );
  assert.equal(gain.change, LOCKER.DUO);
});

test("each side's adjustment is its own bonuses less the other side's anchor", () => {
  const user = rosterOf([p({ id: 1 }), p({ id: 28 }), null, null, null]);
  const cpu = rosterOf([p({ accolades: ["DPOY"] }), null, null, null, null]);
  assert.deepEqual(lockerRoomAdjust({ userRoster: user, cpuRoster: cpu, category: "all-decades" }), {
    user: LOCKER.DUO - LOCKER.ANCHOR,
    cpu: 0,
  });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("more than three players rated 95+ costs power for each one past the third", () => {
  const stars = [95, 96, 97, 98, 99].map((r) => p({}, r));
  const b = lockerRoomBonuses(rosterOf(stars, 10));
  const cooks = b.find((x) => x.id === "cooks");
  assert.equal(cooks?.power, -2 * LOCKER.COOKS);
  assert.ok(!lockerRoomBonuses(rosterOf(stars.slice(0, 3), 10)).some((x) => x.id === "cooks"), "three is fine");
});

test("no bonuses for players who share nothing, and none for teammates in a single-franchise pool", () => {
  assert.deepEqual(ids(rosterOf([p({}), p({}), null, null, null])), []);
  // Lakers Legends: everyone's a Laker, so being Lakers together is worth nothing (as with chemistry).
  const c = p({ teams: ["Suns", "Lakers"], era: "1990s-2000s" });
  const d = p({ teams: ["Mavericks", "Lakers"], era: "2000s-2010s" });
  assert.deepEqual(ids(rosterOf([c, d, null, null, null]), "lakers-legends"), []);
});

test("two players whose main team is the same aren't counted again (main-team chemistry has them)", () => {
  const a = p({ teams: ["Spurs"], era: "2000s" });
  const b = p({ teams: ["Spurs", "Hornets"], era: "2000s" });
  assert.deepEqual(ids(rosterOf([a, b, null, null, null])), []);
});

test('descriptions aren\'t awards: a "DPOY candidate" anchors nothing, an "NBA Champion coach" is no ring', () => {
  const roster = rosterOf([
    p({ accolades: ["DPOY candidate"] }),
    p({ accolades: ["Champion"] }),
    p({ accolades: ["Champion"] }),
    p({ accolades: ["NBA Champion coach"] }),
    null,
  ]);
  assert.deepEqual(ids(roster), []);
});

// ── Invalid ─────────────────────────────────────────────────────────

test("an empty roster earns nothing and costs nothing", () => {
  const empty: Roster = [null, null, null, null, null];
  assert.deepEqual(lockerRoomBonuses(empty), []);
  assert.equal(ownBonus(lockerRoomBonuses(empty)), 0);
  assert.equal(anchorPenalty(lockerRoomBonuses(empty)), 0);
});

test("a player can't be his own duo or teammate (two versions of one player)", () => {
  const a = p({ id: 1, teams: ["Bulls"], season: 1996, era: "1990s" });
  assert.deepEqual(ids(rosterOf([a, { ...a }, null, null, null])), []);
});

test("a full roster leaves nothing to gain from another player", () => {
  const full = rosterOf(["PG", "SG", "SF", "PF", "C"].map((pos) => p({}, 80, pos)));
  assert.deepEqual(lockerRoomGain(full, p({ id: 28 }), "all-decades"), { added: [], change: 0 });
});

test("real teammates count from their seasons, even with the same main team: Jordan and Rodman (Bulls)", () => {
  const jordan = p({ id: 1, teams: ["Bulls"], season: 1991, era: "1990s" });
  const rodman = p({ id: 183, teams: ["Bulls"], season: 1997, era: "1990s" });
  const b = lockerRoomBonuses(rosterOf([jordan, rodman, null, null, null]), "all-decades");
  assert.deepEqual(
    b.map((x) => [x.id, x.label, x.power]),
    [["mates:1-183", `Teammates: ${jordan.name} & ${rodman.name} (Bulls)`, LOCKER.TEAMMATES]],
  );
  // Real teammates count even in a single-franchise pool (Bulls Legends), where sharing a franchise means nothing.
  assert.deepEqual(ids(rosterOf([jordan, rodman, null, null, null]), "bulls-legends"), ["mates:1-183"]);
});

test("the same franchise in different years isn't teammates: Magic and Rodman share the Lakers but never overlapped", () => {
  const magic = p({ id: 6, teams: ["Lakers"], era: "1980s-1990s" });
  const rodman = p({ id: 183, teams: ["Pistons", "Lakers"], era: "1980s-2000s" });
  assert.deepEqual(ids(rosterOf([magic, rodman, null, null, null])), []);
});

test('a season version counts what he won that season: a 1980 champion is a ring, a career "2x Champion" on a 1975 card isn\'t', () => {
  const champ = (id: number) => p({ id, season: 1980, accolades: ["2x Champion"], seasonAccolades: ["Champion"] });
  const off = (id: number) => p({ id, season: 1975, accolades: ["2x Champion"], seasonAccolades: [] });
  assert.ok(ids(rosterOf([champ(9001), champ(9002), champ(9003), null, null])).includes("rings"));
  assert.ok(!ids(rosterOf([off(9001), off(9002), off(9003), null, null])).includes("rings"));
});

// ── Lines on the cards ──────────────────────────────────────────────

test("a roster's bonuses show as lines on the players who earned them, adding up to its power in rating points", () => {
  const jordan = p({ id: 1, name: "Michael Jordan" }, 80, "SG");
  const pippen = p({ id: 28, name: "Scottie Pippen" }, 80, "SF");
  const user = rosterOf([null, jordan, pippen, null, null]);
  const cpu = rosterOf([p({}), null, null, null, null]);
  const lines = lockerRoomSeatAdjustments({ userRoster: user, cpuRoster: cpu, category: "all-decades" });
  // A duo's power, split between the two, as points on each one's rating (a point of power is five rating points).
  const each = (LOCKER.DUO * 5) / 2;
  assert.deepEqual(lines.user[1], [{ label: "Famous duo: Jordan & Pippen", amount: each }]);
  assert.deepEqual(lines.user[2], [{ label: "Famous duo: Jordan & Pippen", amount: each }]);
  assert.deepEqual(lines.user[0], [], "an open spot has none");
  assert.deepEqual(lines.cpu[0], [], "the other side earned nothing");
  const points = lines.user.flat().reduce((sum, a) => sum + a.amount, 0);
  assert.equal(points / 5, lockerRoomAdjust({ userRoster: user, cpuRoster: cpu, category: "all-decades" }).user);
});

test("a pair of teammates each get a line naming the other; the other side's anchor comes off every seated player", () => {
  const a = p({ name: "Dwyane Wade", teams: ["Heat"], season: 2013, era: "2010s" });
  const b = p({ name: "Chris Bosh", teams: ["Heat"], season: 2013, era: "2010s" });
  const user = rosterOf([a, b, null, null, null]);
  const cpu = rosterOf([p({ name: "Ben Wallace", accolades: ["4x DPOY"] }), null, null, null, null]);
  const lines = lockerRoomSeatAdjustments({ userRoster: user, cpuRoster: cpu, category: "all-decades" });
  const against = { label: "Against Ben Wallace's defense (DPOY)", amount: -(LOCKER.ANCHOR * 5) / 2 };
  assert.deepEqual(lines.user[0], [
    { label: "Same season with Chris Bosh", amount: (LOCKER.SAME_SEASON * 5) / 2 },
    against,
  ]);
  assert.deepEqual(lines.user[1], [
    { label: "Same season with Dwyane Wade", amount: (LOCKER.SAME_SEASON * 5) / 2 },
    against,
  ]);
  assert.deepEqual(lines.cpu[0], [], "the anchor's own card has no line: his bonus is on the other side");
});

test("too many cooks is a minus on each of the stars, and nothing on an empty roster", () => {
  // From different decades, so they're no era squad.
  const stars = [95, 96, 97, 98, 99].map((r, i) => p({ era: `${1960 + 10 * i}s` }, r));
  const lines = lockerRoomSeatAdjustments({
    userRoster: rosterOf(stars, 10),
    cpuRoster: rosterOf([], 0),
    category: "",
  });
  for (const seat of lines.user)
    assert.deepEqual(seat, [{ label: "Too many cooks (5 stars)", amount: -(2 * LOCKER.COOKS * 5) / 5 }]);
  const empty = rosterOf([null, null, null, null, null]);
  assert.deepEqual(lockerRoomSeatAdjustments({ userRoster: empty, cpuRoster: empty, category: "" }), {
    user: [[], [], [], [], []],
    cpu: [[], [], [], [], []],
  });
});
