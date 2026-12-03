// The team score shown for each side during a draft (liveTeamScore,
// src/domain/modes/liveScore.ts): the score the side would finish with if the
// draft ended now, by the same formula its mode scores a finished roster with,
// over the players won so far (empty slots left out, not counted as zero).
// Invalid input: n/a, the state is the draft the screen is showing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { blacktopTeamStrength } from "@/domain/modes/blacktop";
import { gmTeamStrength } from "@/domain/modes/fullGm";
import { liveTeamScore } from "@/domain/modes/liveScore";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Player, Roster } from "@/domain/types";
import { blacktopTeam, entry, finishedDraft, gmTeam, madeUpPlayer, namedRoster } from "../../helpers/draft";

const EMPTY: Roster = [null, null, null, null, null];
const close = (a: number | null, b: number) => assert.ok(a !== null && Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

// ── Happy ────────────────────────────────────────────────────────────

test("a full standard roster's live score is its final team score: strength plus chemistry", () => {
  // Kobe and Shaq share the Lakers, so chemistry counts.
  const user = namedRoster("Stephen Curry", "Kobe Bryant", "LeBron James", "Kevin Garnett", "Shaquille O'Neal");
  const s = finishedDraft(user, EMPTY);
  assert.ok(chemistryBoost(user, s.category) > 0, "fixture: the roster has chemistry");
  close(liveTeamScore(s, "user"), teamStrength(user) + chemistryBoost(user, s.category));
});

test("mid-draft, the score averages only the players won so far: a 90 and an 80 make 85, not 34", () => {
  const user: Roster = [entry(madeUpPlayer(90, ["PG"])), null, entry(madeUpPlayer(80, ["SF"])), null, null];
  close(liveTeamScore(finishedDraft(user, EMPTY), "user"), 85);
});

test("a player out of position counts at his penalized rating", () => {
  const center: Roster = [entry(madeUpPlayer(90, ["C"])), null, null, null, null];
  const score = liveTeamScore(finishedDraft(center, EMPTY), "user")!;
  assert.ok(score < 90, `${score}`);
});

test("chemistry counts mid-draft: two teammates score more than the same two from different teams", () => {
  const pair = (teamA: string, teamB: string): Roster => [
    entry(madeUpPlayer(85, ["PG"], teamA)),
    entry(madeUpPlayer(85, ["SG"], teamB)),
    null,
    null,
    null,
  ];
  const together = liveTeamScore(finishedDraft(pair("Bulls", "Bulls"), EMPTY), "user")!;
  const apart = liveTeamScore(finishedDraft(pair("Bulls", "Jazz"), EMPTY), "user")!;
  assert.ok(together > apart, `${together} vs ${apart}`);
});

test("each side is scored from its own roster", () => {
  const user: Roster = [entry(madeUpPlayer(90, ["PG"])), null, null, null, null];
  const cpu: Roster = [entry(madeUpPlayer(70, ["PG"])), null, null, null, null];
  const s = finishedDraft(user, cpu);
  close(liveTeamScore(s, "user"), 90);
  close(liveTeamScore(s, "cpu"), 70);
});

test("Blacktop is scored by Blacktop's own team strength", () => {
  const user = blacktopTeam(88);
  const s = finishedDraft(user, blacktopTeam(70), { rules: "blacktop" });
  assert.equal(liveTeamScore(s, "user"), blacktopTeamStrength(user, s.category));
});

test("Full GM adds the facility bonus for that side's money left", () => {
  const user = gmTeam(85);
  const cpu = gmTeam(85);
  const s = finishedDraft(user, cpu, { rules: "full-gm", budgets: { user: 40, cpu: 0 } });
  const base = gmTeamStrength(user, s.category);
  close(liveTeamScore(s, "user"), base + 5); // $40 left: Elite Campus
  close(liveTeamScore(s, "cpu"), gmTeamStrength(cpu, s.category)); // $0 left: no facilities
});

test("Package Deal scores the two players of each pair won, not the pair's stand-in", () => {
  const standIn = madeUpPlayer(50, ["SF"]);
  const pair: [Player, Player] = [madeUpPlayer(90, ["PG"]), madeUpPlayer(80, ["C"])];
  const user: Roster = [entry(standIn), null, null];
  const s = { ...finishedDraft(user, [null, null, null], { rules: "package" }), packages: { [standIn.id]: pair } };
  close(liveTeamScore(s, "user"), 85);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("before anyone is won, neither side has a score", () => {
  const s = finishedDraft(EMPTY, EMPTY);
  assert.equal(liveTeamScore(s, "user"), null);
  assert.equal(liveTeamScore(s, "cpu"), null);
});

test("a side that hasn't won anyone has no score while the other side does", () => {
  const user: Roster = [entry(madeUpPlayer(90, ["PG"])), null, null, null, null];
  const s = finishedDraft(user, EMPTY, { rules: "blacktop" });
  assert.equal(liveTeamScore(s, "cpu"), null);
  assert.notEqual(liveTeamScore(s, "user"), null);
});
