// How the server saves and rates each AI GM's game, read from its entry in BOT_MODE_PLAYS
// (src/domain/pvp/botModes.ts): which modes are runs and which round they're on, the CPU level a round is rated
// against, Playoff Run's series-by-series rating, and the one mode rated as a CPU game. The games themselves are
// pinned by the golden (botGamesGolden.part*.test.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_MODES, type BotModePlay } from "@/domain/pvp/botModeKinds";
import { BOT_MODE_PLAYS, BOT_RUN_TIER } from "@/domain/pvp/botModes";
import { CINDERELLA_ROUND_COUNT, EXPECTED_SEEDS, seedLevel } from "@/domain/modes/cinderella";

const play = (mode: keyof typeof BOT_MODE_PLAYS): BotModePlay => BOT_MODE_PLAYS[mode];
const HOOKS = ["run", "flow", "runRound", "opponent", "ratedRun", "ratesRound"] as const;

// ── Happy ───────────────────────────────────────────────────────────

test("the Gauntlet is a run: the round is its wins in a row plus one, and the round is rated", () => {
  const gauntlet = play("gauntlet");
  assert.deepEqual(
    [1, 5, 12].map((n) => gauntlet.runRound!(n)),
    [1, 5, 12],
  );
  assert.equal(gauntlet.ratesRound, true);
});

test("Cinderella starts over after the title, and each round is rated against the seed it meets", () => {
  const cinderella = play("cinderella");
  assert.equal(cinderella.runRound!(1), 1);
  assert.equal(cinderella.runRound!(CINDERELLA_ROUND_COUNT), CINDERELLA_ROUND_COUNT);
  assert.equal(cinderella.runRound!(CINDERELLA_ROUND_COUNT + 1), 1);
  assert.equal(cinderella.opponent!(1), seedLevel(EXPECTED_SEEDS[0]));
  assert.equal(cinderella.opponent!(3), seedLevel(EXPECTED_SEEDS[2]));
});

test("a Playoff Run is rated series by series, every one against the All-Star level", () => {
  const rated = play("playoff-run").ratedRun!({ series_result: "2-1", user_won: false } as never);
  assert.deepEqual(rated, [
    { tier: BOT_RUN_TIER, won: true },
    { tier: BOT_RUN_TIER, won: true },
    { tier: BOT_RUN_TIER, won: false },
  ]);
});

test("Standard is paid and rated as a CPU game; Survivor plays a whole run", () => {
  assert.equal(play("standard").flow, "cpu");
  assert.equal(typeof play("survivor").run, "function");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("every other mode is one game, near the bot's level, rated as a mode's game", () => {
  const special = new Set(["gauntlet", "cinderella", "playoff-run", "survivor"]);
  for (const mode of BOT_MODES.filter((m) => !special.has(m))) {
    for (const hook of HOOKS) assert.equal(play(mode)[hook], undefined, `${mode} has ${hook}`);
  }
});

test("a Cinderella round past the last seed meets the last seed's level", () => {
  assert.equal(play("cinderella").opponent!(EXPECTED_SEEDS.length + 3), seedLevel(EXPECTED_SEEDS.at(-1)!));
});

// ── Invalid ─────────────────────────────────────────────────────────

test("every mode the bots play has an entry, and the registry has no mode they don't", () => {
  assert.deepEqual(Object.keys(BOT_MODE_PLAYS).sort(), [...BOT_MODES, "standard"].sort());
});
