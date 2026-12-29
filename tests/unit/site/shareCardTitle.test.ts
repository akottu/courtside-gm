// A shared link's title and description (src/domain/site/shareCards.ts shareTitle, shareDescription).
import { test } from "node:test";
import assert from "node:assert/strict";
import { shareDescription, shareTitle } from "@/domain/site/shareCards";
import { STARTING_BUDGET } from "@/domain/types";
import players from "@/content/players.json";

const id = (name: string) => (players as { id: number; name: string }[]).find((p) => p.name === name)!.id;

// ── Happy ────────────────────────────────────────────────────────────

test("each kind of link gets a title that says what happened and names the site", () => {
  const lineup = [id("Michael Jordan")];
  const titles = [
    shareTitle({ kind: "result", won: true, score: "4-2", opponent: "CPU", category: "modern-day", lineup }),
    shareTitle({ kind: "invite", host: "akottu", category: "modern-day", format: "live" }),
    shareTitle({ kind: "invite", host: "akottu", category: "modern-day", format: "sealed", size: 6 }),
    shareTitle({
      kind: "duel-final",
      winner: "akottu",
      loser: "hoopsdad",
      score: "4-3",
      category: "modern-day",
      lineup,
    }),
    shareTitle({ kind: "group-final", place: 3, size: 8, category: "modern-day", lineup }),
  ];
  assert.deepEqual(titles, [
    "Won 4-2 vs CPU on Courtside GM",
    "akottu challenged you on Courtside GM",
    "akottu wants you in a 6-GM draft on Courtside GM",
    "akottu beat hoopsdad 4-3 on Courtside GM",
    "Finished 3rd of 8 on Courtside GM",
  ]);
});

test("a description says what tapping gets you, with the lineup or the seats left", () => {
  const d = shareDescription({
    kind: "result",
    won: true,
    score: "4-2",
    opponent: "CPU",
    category: "modern-day",
    lineup: [id("Michael Jordan")],
  });
  assert.match(d, /^Jordan\. /);
  assert.match(d, new RegExp(`\\$${STARTING_BUDGET}`));
  const seat = shareDescription({
    kind: "invite",
    host: "a",
    category: "modern-day",
    format: "sealed",
    size: 6,
    filled: 2,
  });
  assert.match(seat, /^Modern Day · 2 of 6 seats filled\./);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the site card's link gets the site's own title and pitch", () => {
  assert.equal(shareTitle({ kind: "default" }), "Courtside GM: draft NBA legends, win the series");
  assert.match(shareDescription({ kind: "default" }), /Free, in your browser\.$/);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an invite with no seat count filled reads as one seat (the host's)", () => {
  const d = shareDescription({ kind: "invite", host: "a", category: "nope", format: "rounds", size: 4 });
  assert.match(d, /^Courtside GM · 1 of 4 seats filled\./);
});
