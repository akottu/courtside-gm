/**
 * Action: the panels a mode adds to the head-to-head match screen (src/components/draft/matchModePanels): Full
 * GM's rules over the draft and its front office under the lineups, Open Book's players still to come, Luxury
 * Tax's meter; a mode without panels adds nothing.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MATCH_MODE_PANELS } from "@/components/draft/matchModePanels";
import { createMatchDraft } from "@/domain/modes/modes";
import { withSeed } from "@/domain/rng";
import { render } from "../../../helpers/ui";
import { setPoolData } from "@/domain/players/poolData";
import { POOL_DATA_JSON } from "@/domain/players/poolData.generated";

// A browser has the players once it has fetched the pool file; here they're handed over from the generated data.
setPoolData(POOL_DATA_JSON);

const draftOf = (mode: Parameters<typeof createMatchDraft>[0]) =>
  withSeed(`panels-${mode}`, () => createMatchDraft(mode, "modern-day"));

test("each mode's panels go where the table says, and show", (t) => {
  assert.deepEqual(Object.keys(MATCH_MODE_PANELS).sort(), ["full-gm", "luxury-tax", "open-book"]);
  assert.deepEqual(Object.keys(MATCH_MODE_PANELS["full-gm"]!).sort(), ["results", "top"]);
  for (const [mode, slot] of [
    ["full-gm", "top"],
    ["full-gm", "results"],
    ["open-book", "board"],
    ["luxury-tax", "board"],
  ] as const) {
    const panel = MATCH_MODE_PANELS[mode]![slot as "top" | "board" | "results"]!;
    const { container } = render(t, <>{panel({ draft: draftOf(mode), opponent: "Rival" })}</>);
    assert.ok((container.textContent ?? "").length > 0, `${mode} ${slot} shows something`);
  }
});

test("a mode without panels adds none", () => {
  assert.equal(MATCH_MODE_PANELS.standard, undefined);
  assert.equal(MATCH_MODE_PANELS.mystery, undefined);
});
