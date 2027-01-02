// What a saved game's mode says about reading it back, checked against the branches the mode engines replaced
// (2027-01-02): the rules a saved game is rebuilt with (src/domain/modes/savedGame rulesForMode), what its results
// screen sets (ModeEngine.resultsFlags), how a resigned game is scored (src/domain/modes/resign), and its coins
// (src/domain/progression/coins modeCoinScale).
import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesForMode } from "@/domain/modes/savedGame";
import { modeEngine } from "@/domain/modes/modeEngines";
import { GAME_MODES } from "@/domain/modes/modes";
import { SAVED_GAME_MODES } from "@/domain/modes/modeRecord";
import { COINS, modeCoinScale } from "@/domain/progression/coins";

const SAVED = Array.from(
  new Set<string>([...SAVED_GAME_MODES, ...GAME_MODES.map((m) => m.id), "cpu", "pvp_async", "pvp_live"]),
);

const before = {
  rules: (mode: string) => (mode === "blacktop" ? "blacktop" : mode === "full-gm" ? "full-gm" : "standard"),
  flags: (mode: string) => ({
    ...(mode === "one-man-show" ? { oneManShow: true } : {}),
    ...(mode === "snake-draft" ? { snake: { order: [] } } : {}),
    ...(mode === "cut-and-choose" ? { cut: { cutter: "user", teamA: [] } } : {}),
  }),
  resignScore: (mode: string) => (mode === "blacktop" ? "1-0" : "4-0"),
  coins: (mode: string) =>
    mode === "cpu" || mode === "standard"
      ? COINS.STANDARD_MULTIPLIER
      : mode === "blacktop"
        ? COINS.BLACKTOP_MULTIPLIER
        : mode === "full-gm"
          ? COINS.FULL_GM_MULTIPLIER
          : 1,
};

// ── Happy ───────────────────────────────────────────────────────────

test("every saved mode is read back with the rules, results flags, resign score and coins it had", () => {
  for (const mode of SAVED) {
    const engine = modeEngine(mode);
    assert.equal(rulesForMode(mode), before.rules(mode), `${mode} rules`);
    assert.deepEqual({ ...engine.resultsFlags?.() }, before.flags(mode), `${mode} flags`);
    assert.equal(engine.singleGame ? "1-0" : "4-0", before.resignScore(mode), `${mode} resign`);
    assert.equal(modeCoinScale(mode), before.coins(mode), `${mode} coins`);
  }
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a game saved with no mode is read as Standard, with the base coins", () => {
  assert.equal(rulesForMode(undefined), "standard");
  assert.equal(modeCoinScale(null), 1);
  assert.equal(modeCoinScale(undefined), 1);
});

test("each rebuild gets its own flags, so one screen's draft can't change another's", () => {
  const a = modeEngine("snake-draft").resultsFlags!();
  const b = modeEngine("snake-draft").resultsFlags!();
  assert.notEqual(a.snake, b.snake);
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a name on every object's prototype has the base coins and Standard's rules", () => {
  for (const junk of ["constructor", "toString", "__proto__"]) {
    assert.equal(modeCoinScale(junk), 1, junk);
    assert.equal(rulesForMode(junk), "standard", junk);
  }
});
