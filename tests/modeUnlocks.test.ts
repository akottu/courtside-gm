import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isModeOpen,
  MODE_UNLOCK_GAMES,
  MODE_UNLOCKS,
  modeItem,
  modesPlayedBefore,
  modeStatuses,
  openModeFor,
} from "@/domain/progression/modeUnlocks";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";

const none = { saved: {}, rated: {} };

test("the ladder: Standard is free, every other mode opens from one before it", () => {
  const ids = new Set(MODE_UNLOCKS.map((m) => m.id));
  for (const m of MODE_UNLOCKS) {
    if (m.id === "standard") assert.equal(m.after, null);
    else {
      assert.ok(m.after && ids.has(m.after), m.id);
      assert.ok(m.cost > 0);
      // Prices never fall as you go up the ladder.
      assert.ok(m.cost >= MODE_UNLOCKS.find((p) => p.id === m.after)!.cost, m.id);
    }
  }
  const s = modeStatuses(none, []);
  assert.deepEqual(
    s.filter((x) => x.unlocked).map((x) => x.id),
    ["standard"],
  );
});

test("five games in the mode before it opens a mode; CPU or rated games, whichever is more", () => {
  const four = modeStatuses({ saved: { cpu: MODE_UNLOCK_GAMES - 1 }, rated: {} }, []);
  assert.equal(four.find((x) => x.id === "blacktop")!.unlocked, false);
  assert.equal(four.find((x) => x.id === "blacktop")!.progress, MODE_UNLOCK_GAMES - 1);
  const five = modeStatuses({ saved: { cpu: 2 }, rated: { standard: MODE_UNLOCK_GAMES } }, []);
  const blacktop = five.find((x) => x.id === "blacktop")!;
  assert.equal(blacktop.unlocked, true);
  assert.equal(blacktop.via, "played");
  // One step only: Full GM still needs Blacktop games.
  assert.equal(five.find((x) => x.id === "full-gm")!.unlocked, false);
});

test("bought and kept modes are open", () => {
  const s = modeStatuses(none, [modeItem("downhill")]);
  assert.equal(s.find((x) => x.id === "downhill")!.via, "owned");
  assert.ok(isModeOpen(s, "downhill"));
  assert.ok(isModeOpen(s, "not-a-mode"));
  assert.deepEqual(modesPlayedBefore({ saved: { mystery: 1, cpu: 9 }, rated: { "full-gm": 3 } }), [
    "mystery",
    "full-gm",
  ]);
});

test("a bot asked for a locked mode plays the nearest open one before it", () => {
  const s = modeStatuses({ saved: { cpu: 5 }, rated: {} }, []);
  assert.equal(openModeFor(s, "downhill"), "deficit");
  assert.equal(openModeFor(s, "blacktop"), "blacktop");
  assert.equal(openModeFor(modeStatuses(none, []), "xfactor"), "standard");
});

test("every mode opened by play has an achievement", () => {
  for (const m of MODE_UNLOCKS.filter((x) => x.after)) {
    const parent = MODE_UNLOCKS.find((p) => p.id === m.after)!;
    if (parent.savedMode)
      assert.ok(
        ACHIEVEMENTS.some((a) => a.id === `mode-${m.id}`),
        m.id,
      );
  }
});
