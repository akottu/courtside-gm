/**
 * Tooling: counting branches on a game's mode outside that mode's own files (scripts/measures/modeBranches.ts,
 * architecture-standards §8). The count may only go down. Not behavior tests of the game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { modeBranchesIn } from "../../../scripts/measures/modeBranches";

const modes = (path: string, code: string) => modeBranchesIn(path, code).map((b) => b.mode);

test("comparisons of a mode with a mode id count, whichever side the id is on and however the mode is named", () => {
  const code = `
    if (mode === "blacktop") {}
    if ("full-gm" !== game.mode) {}
    const x = gameMode == "deficit";
    const y = rules.modeId === "steal";`;
  assert.deepEqual(modes("src/components/play/Picker.tsx", code), ["blacktop", "full-gm", "deficit", "steal"]);
});

test("each case of a switch on a mode counts; the default doesn't", () => {
  const code = `switch (game.mode) { case "mystery": break; case "xfactor": break; default: break; }`;
  assert.deepEqual(modes("src/server/rewards.ts", code), ["mystery", "xfactor"]);
});

test("a branch on a mode inside that mode's own files doesn't count, but one on another mode there does", () => {
  const code = `if (mode === "full-gm") {} if (mode === "blacktop") {}`;
  assert.deepEqual(modes("src/app/full-gm/page.tsx", code), ["blacktop"]);
  assert.deepEqual(modes("src/domain/modes/fullGm.ts", code), ["blacktop"]);
});

test("comparisons that aren't about a mode don't count: other names, two variables, a mode list lookup", () => {
  const code = `
    if (status === "blacktop") {}
    if (model === "full-gm") {}
    if (mode === other) {}
    if (MODES.includes(mode)) {}
    switch (kind) { case "blacktop": break; }`;
  assert.deepEqual(modes("src/components/play/Picker.tsx", code), []);
});

test("a branch is reported with its line", () => {
  const [branch] = modeBranchesIn("src/hooks/useX.ts", `const a = 1;\n\nif (mode === "downhill") {}`);
  assert.deepEqual(branch, { path: "src/hooks/useX.ts", line: 3, mode: "downhill" });
});

test('a comparison of a mode\'s id counts too: `mode.id === "blacktop"`, `gameMode(x).id !== "full-gm"`', () => {
  const code = `if (mode.id === "blacktop") {} if (gameMode(x).id !== "full-gm") {} if (player.id === "blacktop") {}`;
  assert.deepEqual(modes("src/server/matchServer.ts", code), ["blacktop", "full-gm"]);
});
