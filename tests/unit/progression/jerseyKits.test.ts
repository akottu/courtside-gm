// The locker's jersey looks (src/domain/progression/jerseyKits.ts, allStarJerseys.ts): which kind a key is, each
// kind's five tiers (a team's V its NBA Cup jersey, a legend's his season's All-Star jersey), the GM's number, and
// the conference and All-Star jersey a team's season wears.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avatarJerseyKey,
  COLOR_JERSEY_IDS,
  designedJerseyAvatar,
  designedJerseyLabel,
  GRADIENT,
  isJerseyNumber,
  JERSEY_TIER_NAMES,
  jerseyKind,
  jerseyKit,
  NAME_MARK,
  playerKit,
  PREMIUM_JERSEY_IDS,
  TEAM_JERSEY_IDS,
} from "@/domain/progression/jerseyKits";
import { allStarKit, conferenceOf } from "@/domain/progression/allStarJerseys";
import { courtLook } from "@/domain/progression/courtStyles";
import { eraKitsFor } from "@/domain/progression/legendKits";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";

const TIERS = [1, 2, 3, 4, 5] as const;

// ── Happy ────────────────────────────────────────────────────────────

test("each key is its kind: twelve Colors, sixteen Premium, a Teams jersey per locker team, and the legends", () => {
  assert.deepEqual([COLOR_JERSEY_IDS.length, PREMIUM_JERSEY_IDS.length, TEAM_JERSEY_IDS.length], [12, 16, 32]);
  assert.deepEqual(["c-SKY", "p-inferno", "t-LAL", "1", "12-lakers-8"].map(jerseyKind), [
    "colors",
    "premium",
    "teams",
    "legend",
    "legend",
  ]);
});

test("a Colors jersey's tiers are five separate looks, with the number and no name", () => {
  const kits = TIERS.map((t) => jerseyKit("c-SKY", t)!);
  assert.deepEqual(
    kits.map((k) => k.pattern),
    ["panels", "halftone", "band", "sash", "pins"],
  );
  for (const k of kits) assert.equal(k.word, undefined);
});

test("a pale Colors jersey gets a dark number, so it reads", () => {
  for (const pale of ["c-LEMON", "c-SNOW"]) assert.notEqual(jerseyKit(pale, 1)!.num.toUpperCase(), "#FFFFFF", pale);
  assert.equal(jerseyKit("c-HOTRED", 1)!.num.toUpperCase(), "#FFFFFF", "a strong color keeps a white number");
});

test("a Premium jersey arches the GM's name on every tier, one gradient through it, and V is blackout", () => {
  const kits = TIERS.map((t) => jerseyKit("p-inferno", t)!);
  for (const k of kits) {
    assert.equal(k.word, NAME_MARK);
    assert.equal(k.trim, GRADIENT);
    assert.ok((k.gradient?.length ?? 0) >= 2);
  }
  assert.deepEqual(
    kits.map((k) => k.num),
    ["#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF", GRADIENT],
  );
});

test("a Teams jersey arches the team's name; its tier V is its NBA Cup jersey, in its Cup court's colors", () => {
  assert.equal(jerseyKit("t-LAL", 1)!.word, "LAKERS");
  const cup = jerseyKit("t-LAL", 5)!;
  const court = courtLook("LAL", 4)!;
  assert.deepEqual([cup.body, cup.word, cup.num], [court.apron.color, court.apron.text, court.apron.ink]);
  assert.equal(JERSEY_TIER_NAMES.teams[5], "Cup");
  assert.notDeepEqual(jerseyKit("t-LAL", 5), allStarKit(2024, "west"), "not an All-Star jersey");
});

test("a legend's tier V is his season's All-Star jersey for his conference", () => {
  // Jordan's Bulls #23, best in 1996: the East.
  assert.deepEqual(jerseyKit("1", 5), allStarKit(1996, "east"));
});

test("a designed jersey's picture value reads back as its key", () => {
  for (const key of ["c-SKY", "p-inferno", "t-LAL"]) assert.equal(avatarJerseyKey(designedJerseyAvatar(key)), key);
  assert.equal(avatarJerseyKey("jersey:12:Lakers:8"), "12-lakers-8");
});

test("teams play in their conference, and the ones that switched by the season", () => {
  assert.deepEqual(
    [
      conferenceOf("Lakers", 2010),
      conferenceOf("Celtics", 2010),
      conferenceOf("Bulls", 1975),
      conferenceOf("Bulls", 1990),
      conferenceOf("Spurs", 1978),
      conferenceOf("Spurs", 1999),
      conferenceOf("Hornets", 2008),
      conferenceOf("Hornets", 2016),
    ],
    ["west", "east", "west", "east", "east", "west", "west", "east"],
  );
});

test("the East and West wear different All-Star jerseys, and 2026's World team its own", () => {
  assert.notDeepEqual(allStarKit(2004, "east"), allStarKit(2004, "west"));
  assert.notDeepEqual(allStarKit(2026, "west", true), allStarKit(2026, "west"));
});

test("a designed jersey is named for its color, gradient or team", () => {
  assert.deepEqual(["c-SKY", "p-inferno", "t-LAL"].map(designedJerseyLabel), ["Sky Hook", "Inferno", "Lakers"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a season with no game of its own wears the latest earlier year's (1999's lockout: 1998's)", () => {
  assert.deepEqual(allStarKit(1999, "east"), allStarKit(1998, "east"));
  assert.deepEqual(allStarKit(1940, "west"), allStarKit(1951, "west"), "before the first game: the first");
});

test("a World jersey only counts from 2026; a team with no season plays in today's conference", () => {
  assert.deepEqual(allStarKit(2020, "east", true), allStarKit(2020, "east"));
  assert.equal(conferenceOf("Bulls", undefined), "east");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a key that isn't a locker jersey has no kind and no look", () => {
  for (const key of ["c-NOPE", "p-nope", "t-XXX", "zz", "", "90001"]) {
    assert.equal(jerseyKind(key), null, key);
    assert.equal(jerseyKit(key, 1), null, key);
  }
  assert.equal(jerseyKind(null), null);
  assert.equal(avatarJerseyKey("jersey:c-NOPE"), null);
  assert.equal(designedJerseyLabel("c-NOPE"), undefined);
  assert.equal(designedJerseyLabel("1"), undefined, "a legend is named for its player, not here");
  assert.equal(avatarJerseyKey("https://example.com/me.png"), null);
});

test("a GM's number is 0 to 99 or 00, nothing else", () => {
  assert.deepEqual(["0", "7", "23", "99", "00"].map(isJerseyNumber), [true, true, true, true, true]);
  assert.deepEqual(["", "07", "100", "-1", "1.5", "ab", 7, null].map(isJerseyNumber), [
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
});

// ── Legends' researched kits (legendKits) ───────────────────────────────────

const legendKey = (team: string, season: number) => JERSEYS.find((v) => v.team === team && v.season === season)!.key;

test("a legend wears his own season's kits where a team's changed inside one era", () => {
  // Russell, 1964-65: "BOSTON" on the green road. Pierce, 2007-08: the green "BOSTON" alternate with black panels.
  assert.equal(jerseyKit(legendKey("Celtics", 1965), 2)!.word, "BOSTON");
  const pierceAlt = jerseyKit(legendKey("Celtics", 2008), 3)!;
  assert.deepEqual([pierceAlt.word, pierceAlt.pattern], ["BOSTON", "panels"]);
  // The Teams tab wears today's: the black Statement.
  assert.equal(jerseyKit("t-BOS", 3)!.body, "#111111");
});

test("today's City jersey is the Teams tab's, while a legend wears his own season's City", () => {
  const today = jerseyKit("t-BOS", 4)!;
  assert.deepEqual([today.word, today.body], ["BOSTON", "#FFFFFF"]);
  // Kemba Walker, 2019-20: green, a gold "BOSTON".
  assert.deepEqual([jerseyKit(legendKey("Celtics", 2020), 4)!.body], ["#007A33"]);
  // A season before City jerseys doesn't borrow today's.
  assert.notDeepEqual(jerseyKit(legendKey("Celtics", 1986), 4), today);
});

test("an era's season ranges: the kits for a season over the era's own", () => {
  const home = jerseyKit("c-SKY", 1)!;
  const away = jerseyKit("c-SNOW", 1)!;
  const era = { home, seasons: [{ from: 1960, to: 1970, kits: { home: away } }] };
  assert.equal(eraKitsFor(era, 1965)!.home, away);
  assert.equal(eraKitsFor(era, 1975)!.home, home);
  assert.equal(eraKitsFor(era, undefined)!.home, home, "no season (the Teams tab): the era's own");
  assert.equal(eraKitsFor(undefined, 1965), undefined);
});

// ── A player's card jersey (playerKit) ───────────────────────────────────────

test("a player wears one of his team's real kits of that season, the same one every time", () => {
  const morris = playerKit("Knicks", 2020, "Marcus Morris Sr.|2020");
  assert.deepEqual(morris, playerKit("Knicks", 2020, "Marcus Morris Sr.|2020"));
  assert.ok(morris, "a Knicks kit");
});

test("a board isn't all one kit: players of one team and season wear different ones", () => {
  const bodies = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((s) => playerKit("Celtics", 2008, s)!.body));
  assert.ok(bodies.size > 1, "more than one kit");
});

test("a team with no kits or no team gives no card jersey (the old drawing stands in)", () => {
  assert.equal(playerKit("Nowhere Nomads", 1996, "x|1996"), null);
  assert.equal(playerKit(undefined, 2020, "x"), null);
});
