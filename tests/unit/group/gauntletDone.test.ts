// Whether a legacy Gauntlet is over (gauntletDone, src/domain/pvp/groupGauntlet.ts):
// the server ends it once nobody is still climbing.
// Invalid input: n/a, it takes only the server's stored GauntletState.
import assert from "node:assert/strict";
import { test } from "node:test";
import { closeEntry, gauntletDone, type GauntletState } from "@/domain/pvp/groupGauntlet";
import { gauntletEntry } from "../../helpers/pvp";

const legacy = (players: GauntletState["players"]): GauntletState => ({ rounds: [], players, deadline: null });

test("once every GM is out or has cleared all seven rounds, the Gauntlet is over", () => {
  const g = legacy([
    gauntletEntry("out", [{}, { won: false }]),
    gauntletEntry(
      "cleared",
      Array.from({ length: 7 }, () => ({})),
    ),
    closeEntry(gauntletEntry("timed-out", [{}])),
  ]);

  assert.equal(gauntletDone(g), true);
});

test("while even one GM is still climbing, it isn't over", () => {
  const g = legacy([gauntletEntry("out", [{ won: false }]), gauntletEntry("climbing", [{}, {}])]);

  assert.equal(gauntletDone(g), false);
});
