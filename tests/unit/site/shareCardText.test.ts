// What each link-preview card says (src/domain/site/shareCards.ts cardText).
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardText } from "@/domain/site/shareCards";
import players from "@/content/players.json";

const id = (name: string) => (players as { id: number; name: string }[]).find((p) => p.name === name)!.id;
const LINEUP = [id("Larry Bird"), id("Michael Jordan"), id("Magic Johnson")];

// ── Happy ────────────────────────────────────────────────────────────

test("a result card says won or lost, shows the score big and names the lineup best first", () => {
  const t = cardText({
    kind: "result",
    won: true,
    score: "4-2",
    opponent: "CPU",
    category: "modern-day",
    lineup: LINEUP,
  });
  assert.deepEqual(t.lines, ["Won the series"]);
  assert.equal(t.score, "4-2");
  assert.equal(t.label, "Modern Day · vs CPU");
  // Best first: Jordan is rated highest of the three.
  assert.equal(t.sub?.split(" · ")[0], "Jordan");
  assert.deepEqual(new Set(t.sub?.split(" · ")), new Set(["Jordan", "Magic", "Bird"]));
  assert.equal(t.cta, "Beat my lineup");
});

test("an invite names the host: a head-to-head challenge, or seats in a group draft", () => {
  const duel = cardText({ kind: "invite", host: "akottu", category: "modern-day", format: "live", live: true });
  assert.deepEqual(duel.lines, ["akottu", "challenged you"]);
  assert.equal(duel.label, "Head-to-head · Live");
  const group = cardText({
    kind: "invite",
    host: "akottu",
    category: "modern-day",
    format: "sealed",
    size: 6,
    filled: 3,
  });
  assert.equal(group.label, "6-GM draft");
  assert.equal(group.sub, "Modern Day · 3 of 6 seats filled");
  assert.equal(group.cta, "Take a seat");
});

test("a group finish says first place, a later place with the champion, or the winner by name", () => {
  const base = { kind: "group-final" as const, size: 6, category: "modern-day", lineup: LINEUP };
  assert.deepEqual(cardText({ ...base, place: 1 }).lines, ["Won the draft", "against 5 GMs"]);
  const second = cardText({ ...base, place: 2, champion: "hoopsdad" });
  assert.deepEqual(second.lines, ["Finished 2nd", "of 6 GMs"]);
  assert.equal(second.sub, "hoopsdad took the title");
  assert.deepEqual(cardText({ ...base, place: 1, who: "akottu" }).lines, ["akottu", "won the draft"]);
});

test("a weekly challenge names the place with the right ordinal", () => {
  const at = (rank: number) =>
    cardText({ kind: "challenge", rank, of: 120, score: "4-1", rating: "80.0", category: "modern-day", lineup: [] })
      .lines[0];
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(at), [
    "1st of 120",
    "2nd of 120",
    "3rd of 120",
    "4th of 120",
    "11th of 120",
    "12th of 120",
    "13th of 120",
    "21st of 120",
    "22nd of 120",
    "101st of 120",
  ]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a lost result says so, and a pool nobody knows reads as the site's name", () => {
  const t = cardText({
    kind: "result",
    won: false,
    score: "2-4",
    opponent: "CPU",
    category: "no-such-pool",
    lineup: [],
  });
  assert.deepEqual(t.lines, ["Lost the series"]);
  assert.equal(t.label, "Courtside GM · vs CPU");
  assert.equal(t.sub, "");
});

// ── Invalid input ────────────────────────────────────────────────────

test("lineup ids that aren't players are left out of the names", () => {
  const t = cardText({
    kind: "result",
    won: true,
    score: "4-0",
    opponent: "CPU",
    category: "modern-day",
    lineup: [999999, LINEUP[0]],
  });
  assert.equal(t.sub, "Bird");
});
