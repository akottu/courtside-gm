// Which modes a player has open (modeStatuses, src/domain/progression/modeUnlocks.ts;
// /api/modes and the Play page read it): Standard is free; every other mode
// opens after MODE_UNLOCK_GAMES games in the mode before it, counting CPU or
// rated games, whichever is more, or by owning it ("mode:<id>").
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_UNLOCK_GAMES, modeItem, modeStatuses, type ModePlays } from "@/domain/progression/modeUnlocks";

const NONE: ModePlays = { saved: {}, rated: {} };
const status = (plays: ModePlays, owned: string[], id: string) => modeStatuses(plays, owned).find((s) => s.id === id)!;
const openIds = (plays: ModePlays, owned: string[] = []) =>
  modeStatuses(plays, owned)
    .filter((s) => s.unlocked)
    .map((s) => s.id);

// ── Happy ────────────────────────────────────────────────────────────

test("a new player has only Standard open, for free", () => {
  assert.deepEqual(openIds(NONE), ["standard"]);
  assert.equal(status(NONE, [], "standard").via, "free");
});

test("five Standard games against the CPU open the three modes after Standard, by play", () => {
  const plays = { saved: { cpu: MODE_UNLOCK_GAMES }, rated: {} };
  assert.deepEqual(openIds(plays), ["standard", "blacktop", "mystery", "deficit"]);
  assert.equal(status(plays, [], "blacktop").via, "played");
});

test("five rated games in Standard open the next modes too", () => {
  assert.equal(status({ saved: {}, rated: { standard: MODE_UNLOCK_GAMES } }, [], "blacktop").unlocked, true);
});

test("a mode opens one step only: Blacktop games open Full GM, Standard games don't", () => {
  assert.equal(status({ saved: { cpu: 50 }, rated: {} }, [], "full-gm").unlocked, false);
  assert.equal(status({ saved: { blacktop: MODE_UNLOCK_GAMES }, rated: {} }, [], "full-gm").unlocked, true);
});

test("a bought mode is open as owned, even with nothing played before it", () => {
  const s = status(NONE, [modeItem("downhill")], "downhill");
  assert.equal(s.unlocked, true);
  assert.equal(s.via, "owned");
});

test("progress counts the games in the mode before, up to the number needed; played counts the mode's own", () => {
  const plays = { saved: { cpu: 12, blacktop: 2 }, rated: { blacktop: 3 } };
  const s = status(plays, [], "blacktop");
  assert.equal(s.progress, MODE_UNLOCK_GAMES);
  assert.equal(s.played, 3, "the larger of 2 CPU and 3 rated games");
  assert.equal(s.afterName, "Standard");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("one game short keeps the mode closed, showing the progress made", () => {
  const s = status({ saved: { cpu: MODE_UNLOCK_GAMES - 1 }, rated: {} }, [], "blacktop");
  assert.equal(s.unlocked, false);
  assert.equal(s.via, null);
  assert.equal(s.progress, MODE_UNLOCK_GAMES - 1);
});

test("CPU and rated games aren't added together: 3 of each is still short of 5", () => {
  assert.equal(status({ saved: { cpu: 3 }, rated: { standard: 3 } }, [], "blacktop").unlocked, false);
});

test("The Cut has no games of its own to count: played stays 0", () => {
  const s = status({ saved: { "group-gauntlet": 4 }, rated: { "group-gauntlet": 4 } }, [], "group-gauntlet");
  assert.equal(s.played, 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("owned items that aren't modes and games in unknown modes open nothing", () => {
  const plays = { saved: { "not-a-mode": 99 }, rated: { "not-a-mode": 99 } };
  assert.deepEqual(openIds(plays, ["downhill", "ring:gold", "mode:not-a-mode"]), ["standard"]);
});
