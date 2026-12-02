// The template recap of a single Blacktop game to 21 (generateGameNarrative,
// src/domain/recap/narrative.ts; generateSeriesNarrative uses it for Blacktop's
// one game): the winner's top scorer, the score, the loser's mismatch and top scorer.
// Invalid input: n/a, the series always comes from simulateBlacktopSeries for the same two rosters.
import assert from "node:assert/strict";
import { test } from "node:test";
import { simulateBlacktopSeries } from "@/domain/modes/blacktop";
import { generateGameNarrative } from "@/domain/recap/narrative";
import { withSeed } from "@/domain/rng";
import type { SeriesResult } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";
import { blacktopTeam, madeUpPlayer, rosterOf } from "../../helpers/draft";

/** The first of `tries` seeded games between these threes that `want` (the user wins or loses). */
function firstGame(prefix: string, user: Roster, cpu: Roster, want: "user" | "cpu"): SeriesResult {
  for (let i = 0; i < 40; i++) {
    const bt = withSeed(`${prefix}-${i}`, () => simulateBlacktopSeries(user, cpu));
    // One game on a neutral court, in the shared series shape (as simulateMatchSeries stores it).
    if (bt.winner === want) return { ...bt, games: bt.games.map((g) => ({ ...g, userHomeCourt: false })) };
  }
  throw new Error(`fixture: no ${want} win in 40 games`);
}
const names = (r: Roster) => r.map((e) => e!.player.name);
const scoreline = (s: SeriesResult) => {
  const g = s.games[0];
  return `${Math.max(g.userScore, g.cpuScore)}-${Math.min(g.userScore, g.cpuScore)}`;
};
const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);

// ── Happy ───────────────────────────────────────────────────────────

test("your win leads with one of your players and his points, and gives the final score", () => {
  const [you, cpu] = [blacktopTeam(84), blacktopTeam(80)];
  const s = firstGame("game-recap-win", you, cpu, "user");

  const text = generateGameNarrative(s, you, cpu);

  const [lead] = sentences(text);
  assert.ok(
    names(you).some((n) => lead.includes(n)),
    lead,
  );
  assert.match(lead, /\d+/);
  assert.match(lead, /your squad/i);
  assert.ok(text.includes(scoreline(s)), text);
});

test("the recap reads cleanly: capitalized sentences, no unfilled placeholders", () => {
  const [you, cpu] = [blacktopTeam(82), blacktopTeam(82)];
  const s = firstGame("game-recap-clean", you, cpu, "user");

  const text = generateGameNarrative(s, you, cpu);

  assert.ok(!text.includes("{"), text);
  for (const line of sentences(text)) assert.match(line, /^[A-Z0-9]/, line);
  assert.match(text, /[.!?]$/);
});

test("the same game always gets the same recap", () => {
  const [you, cpu] = [blacktopTeam(83), blacktopTeam(81)];
  const s = firstGame("game-recap-same", you, cpu, "user");

  assert.equal(generateGameNarrative(s, you, cpu), generateGameNarrative(s, you, cpu));
});

// ── Sad: you lose ───────────────────────────────────────────────────

test("your loss leads with the CPU's top scorer, gives the score winner first, and a line names your own top scorer", () => {
  const [you, cpu] = [blacktopTeam(80), blacktopTeam(84)];
  const s = firstGame("game-recap-loss", you, cpu, "cpu");

  const text = generateGameNarrative(s, you, cpu);

  const [lead, ...rest] = sentences(text);
  assert.ok(
    names(cpu).some((n) => lead.includes(n)),
    lead,
  );
  assert.match(lead, /the CPU/i);
  assert.ok(text.includes(scoreline(s)), text);
  assert.ok(
    rest.some((line) => names(you).some((n) => line.includes(n))),
    text,
  );
});

test("a loser who played a center at guard has it called out by name and slot", () => {
  const center = madeUpPlayer(84, ["C"]);
  const you = rosterOf([center, madeUpPlayer(84, ["SF"]), madeUpPlayer(84, ["PF"])]);
  const cpu = blacktopTeam(84);
  const s = firstGame("game-recap-mismatch", you, cpu, "cpu");

  const text = generateGameNarrative(s, you, cpu);

  const line = sentences(text).find((l) => l.includes(`${center.name} (C)`));
  assert.ok(line, text);
  assert.match(line, /guard/);
});
