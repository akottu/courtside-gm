// The line under a player's name (playerLine, src/domain/types.ts): positions, his season or
// era, and the team he's wearing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { playerLine } from "@/domain/types";

// ── Happy ───────────────────────────────────────────────────────────

test("a season version reads positions, season and team", () => {
  assert.equal(
    playerLine({ positions: ["PG"], era: "1990s", season: 1998, teams: ["Trail Blazers", "Knicks"] }),
    "PG · 1998 · Trail Blazers",
  );
});

test("a player without a season shows his era", () => {
  assert.equal(
    playerLine({ positions: ["SG", "PG"], era: "1960s-1970s", teams: ["Lakers"] }),
    "SG/PG · 1960s-1970s · Lakers",
  );
});

// ── Sad ─────────────────────────────────────────────────────────────

test("no team on file: the line just stops at the year", () => {
  assert.equal(playerLine({ positions: ["C"], era: "2000s", season: 2005, teams: [] }), "C · 2005");
});
