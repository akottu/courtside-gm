// Which modes a player has open (modeStatuses, src/domain/progression/modeUnlocks.ts;
// /api/modes and the Play page read it): Standard is free; every other mode goes
// on sale after MODE_UNLOCK_GAMES games in the mode before it (CPU or rated
// games, whichever is more; a Gauntlet's finished runs), and opens only once
// it's owned ("mode:<id>", bought or kept from before).
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_UNLOCK_GAMES, modeItem, modeStatuses, ownsMode, type ModePlays } from "@/domain/progression/modeUnlocks";

const NONE: ModePlays = { saved: {}, rated: {} };
const status = (plays: ModePlays, owned: string[], id: string) => modeStatuses(plays, owned).find((s) => s.id === id)!;
const ids = (plays: ModePlays, owned: string[], pick: "unlocked" | "forSale") =>
  modeStatuses(plays, owned)
    .filter((s) => s[pick])
    .map((s) => s.id);

// ── Happy ────────────────────────────────────────────────────────────

test("a new player has only Standard open, for free, and nothing on sale", () => {
  assert.deepEqual(ids(NONE, [], "unlocked"), ["standard"]);
  assert.deepEqual(ids(NONE, [], "forSale"), ["standard"]);
  assert.equal(status(NONE, [], "standard").via, "free");
});

test("five Standard games put the first mode of each group on sale, and open none of them", () => {
  const plays = { saved: { cpu: MODE_UNLOCK_GAMES }, rated: {} };
  assert.deepEqual(ids(plays, [], "forSale").sort(), [
    "blacktop",
    "deficit",
    "gauntlet",
    "group-gauntlet",
    "mystery",
    "standard",
  ]);
  assert.deepEqual(ids(plays, [], "unlocked"), ["standard"]);
  const blacktop = status(plays, [], "blacktop");
  assert.deepEqual([blacktop.forSale, blacktop.unlocked, blacktop.via], [true, false, null]);
});

test("on sale and owned, a mode is open", () => {
  const plays = { saved: { cpu: MODE_UNLOCK_GAMES }, rated: {} };
  const s = status(plays, [modeItem("blacktop")], "blacktop");
  assert.deepEqual([s.unlocked, s.via, s.forSale], [true, "owned", true]);
});

test("five rated Standard games put the next modes on sale too", () => {
  assert.equal(status({ saved: {}, rated: { standard: MODE_UNLOCK_GAMES } }, [], "blacktop").forSale, true);
});

test("each group climbs its own ladder: Gauntlet runs for Playoff Run, The Cut's games for Sealed List", () => {
  assert.equal(status({ saved: {}, rated: {}, gauntletRuns: MODE_UNLOCK_GAMES }, [], "playoff-run").forSale, true);
  assert.equal(status({ saved: {}, rated: { gauntlet: MODE_UNLOCK_GAMES } }, [], "sealed-list").forSale, true);
  // Heads up games no longer put Runs or Group modes on sale.
  const headsUp = { saved: { blacktop: 50, nomination: 50 }, rated: {} };
  assert.equal(status(headsUp, [], "gauntlet").forSale, false);
  assert.equal(status(headsUp, [], "sealed-list").forSale, false);
});

test("a mode goes on sale one step only: Blacktop games for Full GM, Standard games don't", () => {
  assert.equal(status({ saved: { cpu: 50 }, rated: {} }, [], "full-gm").forSale, false);
  assert.equal(status({ saved: { blacktop: MODE_UNLOCK_GAMES }, rated: {} }, [], "full-gm").forSale, true);
});

test("an owned mode is open even with nothing played before it (bought or kept from before)", () => {
  const s = status(NONE, [modeItem("downhill")], "downhill");
  assert.deepEqual([s.unlocked, s.via, s.forSale], [true, "owned", true]);
});

test("progress counts the games in the mode before, up to the number needed; played counts the mode's own", () => {
  const plays = { saved: { cpu: 12, blacktop: 2 }, rated: { blacktop: 3 } };
  const s = status(plays, [], "blacktop");
  assert.equal(s.progress, MODE_UNLOCK_GAMES);
  assert.equal(s.played, 3, "the larger of 2 CPU and 3 rated games");
  assert.equal(s.afterName, "Standard");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("one game short keeps the mode off sale and closed, showing the progress made", () => {
  const s = status({ saved: { cpu: MODE_UNLOCK_GAMES - 1 }, rated: {} }, [], "blacktop");
  assert.deepEqual([s.unlocked, s.forSale, s.via, s.progress], [false, false, null, MODE_UNLOCK_GAMES - 1]);
});

test("CPU and rated games aren't added together: 3 of each is still short of 5", () => {
  assert.equal(status({ saved: { cpu: 3 }, rated: { standard: 3 } }, [], "blacktop").forSale, false);
});

test("Gauntlet rounds aren't runs: twelve saved rounds with no finished run put nothing on sale", () => {
  assert.equal(status({ saved: { gauntlet: 12 }, rated: { "solo-gauntlet": 12 } }, [], "playoff-run").forSale, false);
});

// ── Invalid input ────────────────────────────────────────────────────

test("owned items that aren't modes and games in unknown modes open nothing", () => {
  const plays = { saved: { "not-a-mode": 99 }, rated: { "not-a-mode": 99 } };
  assert.deepEqual(ids(plays, ["downhill", "ring:gold", "mode:not-a-mode"], "unlocked"), ["standard"]);
});

test("owning a mode that was replaced owns its replacement: Open Book opens Give and Take, and nothing else", () => {
  const owned = [modeItem("open-book")];
  const s = status(NONE, owned, "give-and-take");
  assert.equal(s.unlocked, true);
  assert.equal(s.via, "owned");
  assert.deepEqual(ids(NONE, owned, "unlocked").sort(), ["give-and-take", "standard"]);
  assert.equal(status(NONE, [], "give-and-take").unlocked, false, "without it, Give and Take is locked like any mode");
});

test("ownsMode: a mode owned directly or through the mode it replaced; nothing for another mode's item or a bad id", () => {
  assert.equal(ownsMode(new Set([modeItem("give-and-take")]), "give-and-take"), true);
  assert.equal(ownsMode(new Set([modeItem("open-book")]), "give-and-take"), true);
  assert.equal(ownsMode(new Set([modeItem("mulligan")]), "locker-room"), true);
  assert.equal(ownsMode(new Set([modeItem("open-book")]), "nomination"), false);
  assert.equal(ownsMode(new Set(["open-book"]), "give-and-take"), false, "the item needs its mode: prefix");
  assert.equal(ownsMode(new Set(), ""), false);
});
