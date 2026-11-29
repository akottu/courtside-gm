import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameRecord } from "@/domain/gameRecord";
import { CATEGORIES } from "@/domain/players/categories";
import { RATING_TIERS, ratingTier } from "@/domain/players/ratingTiers";
import { TIERS, getTier } from "@/domain/players/tiers";
import { THEMES, dailyTheme } from "@/domain/progression/dailyThemes";
import { parseGmTitle } from "@/domain/progression/parseGmTitle";
import { categoryName, computeProfileStats } from "@/domain/simulation/stats";

// The daily draft page refuses a pool smaller than this (src/app/draft/page.tsx).
const DAILY_DRAFT_MIN_POOL = 10;

const HOF = CATEGORIES[0].id;
const OTHER = CATEGORIES[1].id;

/** A saved game with only the fields profile stats read. */
function game(id: string, userWon: boolean, rating: number, category: string = HOF): GameRecord {
  return {
    id,
    user_id: "u",
    category,
    user_roster: [],
    cpu_roster: [],
    user_avg_rating: rating,
    cpu_avg_rating: 85,
    series_result: userWon ? "4-2" : "2-4",
    user_won: userWon,
    draft_history: [],
    series_log: [],
    recap_text: null,
    recap_source: null,
    played_at: `2026-11-${String(10 + Number(id.replace(/\D/g, "") || 0)).padStart(2, "0")}T12:00:00Z`,
  };
}

// ---------- computeProfileStats ----------

test("no games gives an empty record with a zero-length win streak and no best team", () => {
  const s = computeProfileStats([]);
  assert.equal(s.gamesPlayed, 0);
  assert.equal(s.wins, 0);
  assert.equal(s.losses, 0);
  assert.equal(s.winPct, 0);
  assert.equal(s.avgTeamRating, 0);
  assert.deepEqual(s.byCategory, []);
  assert.equal(s.bestTeam, null);
  assert.deepEqual(s.streak, { type: "win", count: 0 });
});

test("all wins gives a perfect record and a win streak covering every game", () => {
  const s = computeProfileStats([game("g1", true, 90), game("g2", true, 88), game("g3", true, 86)]);
  assert.equal(s.wins, 3);
  assert.equal(s.losses, 0);
  assert.equal(s.winPct, 100);
  assert.deepEqual(s.streak, { type: "win", count: 3 });
});

test("the streak counts only the most recent unbroken run, read from the front (newest first)", () => {
  // Newest first: L, L, W, L
  const games = [game("g4", false, 80), game("g3", false, 81), game("g2", true, 82), game("g1", false, 83)];
  assert.deepEqual(computeProfileStats(games).streak, { type: "loss", count: 2 });
});

test("the same games in oldest-first order give a different streak, so callers must pass newest first", () => {
  const newestFirst = [game("g3", true, 80), game("g2", false, 80), game("g1", false, 80)];
  const oldestFirst = [...newestFirst].reverse();
  assert.deepEqual(computeProfileStats(newestFirst).streak, { type: "win", count: 1 });
  assert.deepEqual(computeProfileStats(oldestFirst).streak, { type: "loss", count: 2 });
});

test("win percentage is rounded to one decimal place", () => {
  const oneOfThree = computeProfileStats([game("g1", true, 80), game("g2", false, 80), game("g3", false, 80)]);
  assert.equal(oneOfThree.winPct, 33.3);
  const twoOfThree = computeProfileStats([game("g1", true, 80), game("g2", true, 80), game("g3", false, 80)]);
  assert.equal(twoOfThree.winPct, 66.7);
});

test("average team rating is rounded to one decimal place", () => {
  const s = computeProfileStats([game("g1", true, 90), game("g2", true, 85), game("g3", true, 85)]);
  assert.equal(s.avgTeamRating, 86.7);
});

test("the best team is the game with the highest team rating, win or lose", () => {
  const s = computeProfileStats([game("g1", true, 84), game("g2", false, 93, OTHER), game("g3", true, 90)]);
  assert.equal(s.bestTeam?.gameId, "g2");
  assert.equal(s.bestTeam?.avgRating, 93);
  assert.equal(s.bestTeam?.userWon, false);
  assert.equal(s.bestTeam?.category, OTHER);
  assert.equal(s.bestTeam?.categoryName, CATEGORIES[1].name);
});

test("ratings stored as strings (Postgres numeric) are read as numbers", () => {
  const g = { ...game("g1", true, 0), user_avg_rating: "91.4" as unknown as number };
  const s = computeProfileStats([g]);
  assert.equal(s.bestTeam?.avgRating, 91.4);
  assert.equal(s.avgTeamRating, 91.4);
});

test("per-category records count games, wins, losses and the best rating, most-played first", () => {
  const s = computeProfileStats([
    game("g1", true, 80, OTHER),
    game("g2", false, 88, HOF),
    game("g3", true, 92, OTHER),
    game("g4", false, 85, OTHER),
  ]);
  assert.equal(s.byCategory.length, 2);
  const [first, second] = s.byCategory;
  assert.equal(first.category, OTHER);
  assert.equal(first.name, CATEGORIES[1].name);
  assert.equal(first.games, 3);
  assert.equal(first.wins, 2);
  assert.equal(first.losses, 1);
  assert.equal(first.winPct, 66.7);
  assert.equal(first.bestRating, 92);
  assert.equal(second.category, HOF);
  assert.equal(second.games, 1);
  assert.equal(second.winPct, 0);
});

test("categories with the same number of games are ordered by name", () => {
  const [a, b] = [CATEGORIES[0], CATEGORIES[1]];
  const s = computeProfileStats([game("g1", true, 80, a.id), game("g2", true, 80, b.id)]);
  const expected = [a.name, b.name].sort((x, y) => x.localeCompare(y));
  assert.deepEqual(
    s.byCategory.map((c) => c.name),
    expected,
  );
});

// ---------- categoryName ----------

test("categoryName uses the category's name, then a daily theme's name", () => {
  assert.equal(categoryName(CATEGORIES[0].id), CATEGORIES[0].name);
  const theme = THEMES.find((t) => !CATEGORIES.some((c) => c.id === t.id))!;
  assert.equal(categoryName(theme.id), theme.name);
});

test("categoryName turns an unknown kebab-case id into Title Case", () => {
  assert.equal(categoryName("made-up-pool-xyz"), "Made Up Pool Xyz");
});

// ---------- parseGmTitle ----------

test("a title line and a reason line are both parsed", () => {
  assert.deepEqual(parseGmTitle("The Architect\nBuilt a dynasty through shrewd trades."), {
    parsedTitle: "The Architect",
    parsedReason: "Built a dynasty through shrewd trades.",
  });
});

test("surrounding whitespace, blank lines and quotes around the title are removed", () => {
  const r = parseGmTitle('\n   "Showtime Maestro"   \n\n  loves fast breaks and flashy guards  \n');
  assert.equal(r.parsedTitle, "Showtime Maestro");
  assert.equal(r.parsedReason, "Loves fast breaks and flashy guards.");
});

test("a leading 'Because' is dropped from the reason and it is capitalised and ends with a period", () => {
  assert.equal(
    parseGmTitle("Big Man Whisperer\nbecause he always drafts centers").parsedReason,
    "He always drafts centers.",
  );
});

test("a reason that already ends with ! keeps it", () => {
  assert.equal(parseGmTitle("Mr. Clutch\nWins every close series!").parsedReason, "Wins every close series!");
});

test("a title with no reason line has a null reason", () => {
  assert.deepEqual(parseGmTitle("The Professor"), { parsedTitle: "The Professor", parsedReason: null });
});

test("a reason that is too short is dropped", () => {
  assert.equal(parseGmTitle("The Professor\nok").parsedReason, null);
});

test("a reason that reads like model self-talk or repeats the title is dropped", () => {
  assert.equal(parseGmTitle("The Professor\nI chose this because of the picks.").parsedReason, null);
  assert.equal(parseGmTitle("The Professor\nThe Professor fits this GM well.").parsedReason, null);
  assert.equal(parseGmTitle(`The Professor\n${"word ".repeat(25)}`).parsedReason, null);
});

test("a title of more than four words is rejected", () => {
  assert.deepEqual(parseGmTitle("One Two Three Four Five"), { parsedTitle: null, parsedReason: null });
});

test("a long first line with no short title at its start is rejected", () => {
  assert.deepEqual(parseGmTitle("here is my reasoning about this general manager's habits"), {
    parsedTitle: null,
    parsedReason: null,
  });
});

test("empty or whitespace-only output gives no usable title", () => {
  // Callers check `if (parsedTitle)`; see the report for why this isn't asserted as null.
  assert.ok(!parseGmTitle("").parsedTitle);
  assert.ok(!parseGmTitle("  \n \n").parsedTitle);
  assert.equal(parseGmTitle("").parsedReason, null);
});

// ---------- getTier (player rating tiers) ----------

test("each player tier starts exactly at its minimum, and one point below is the next tier down", () => {
  for (let i = 0; i < TIERS.length - 1; i++) {
    const tier = TIERS[i];
    assert.equal(getTier(tier.min).name, tier.name, `${tier.min}`);
    assert.equal(getTier(tier.max).name, tier.name, `${tier.max}`);
    assert.equal(getTier(tier.min - 1).name, TIERS[i + 1].name, `${tier.min - 1}`);
  }
});

test("the highest player tier covers its top value and the lowest catches everything below", () => {
  assert.equal(getTier(TIERS[0].max).name, TIERS[0].name);
  const lowest = TIERS[TIERS.length - 1];
  assert.equal(getTier(0).name, lowest.name);
  assert.equal(getTier(-5).name, lowest.name);
});

// ---------- ratingTier (mode rating tiers) ----------

test("each rating tier starts exactly at its minimum, and one point below is the next tier down", () => {
  for (let i = 0; i < RATING_TIERS.length - 1; i++) {
    const tier = RATING_TIERS[i];
    assert.equal(ratingTier(tier.min).name, tier.name, `${tier.min}`);
    assert.equal(ratingTier(tier.min - 1).name, RATING_TIERS[i + 1].name, `${tier.min - 1}`);
  }
});

test("the top rating tier has no ceiling and the bottom tier has no floor", () => {
  assert.equal(ratingTier(1_000_000).name, RATING_TIERS[0].name);
  assert.equal(ratingTier(-1_000_000).name, RATING_TIERS[RATING_TIERS.length - 1].name);
  assert.equal(ratingTier(0).name, RATING_TIERS[RATING_TIERS.length - 1].name);
});

// ---------- dailyTheme ----------

test("the daily theme is the same for any two instants on the same Eastern day", () => {
  const morning = dailyTheme(new Date("2026-11-28T14:00:00Z"));
  const lateNight = dailyTheme(new Date("2026-11-29T04:30:00Z"));
  assert.equal(morning.theme.id, lateNight.theme.id);
  assert.equal(morning.dateLabel, lateNight.dateLabel);
  assert.deepEqual(
    morning.pool.map((p) => p.id),
    lateNight.pool.map((p) => p.id),
  );
});

test("the date label is the Eastern date, not the UTC date", () => {
  // 04:30 UTC on Nov 29 is 23:30 on Nov 28 in New York.
  assert.equal(dailyTheme(new Date("2026-11-29T04:30:00Z")).dateLabel, "2026-11-28");
  assert.equal(dailyTheme(new Date("2026-11-29T05:30:00Z")).dateLabel, "2026-11-29");
  // Daylight time: 03:30 UTC on Jul 5 is 23:30 on Jul 4 in New York.
  assert.equal(dailyTheme(new Date("2026-07-05T03:30:00Z")).dateLabel, "2026-07-04");
});

test("every day's pool has enough players for the daily draft", () => {
  for (let i = 0; i < 60; i++) {
    const day = dailyTheme(new Date(Date.UTC(2026, 0, 1 + i, 17)));
    assert.ok(day.pool.length >= DAILY_DRAFT_MIN_POOL, `${day.dateLabel}: ${day.theme.id} has ${day.pool.length}`);
  }
});

test("themes vary from day to day and don't repeat on consecutive days", () => {
  const ids: string[] = [];
  for (let i = 0; i < 30; i++) ids.push(dailyTheme(new Date(Date.UTC(2026, 10, 1 + i, 17))).theme.id);
  assert.ok(new Set(ids).size > 1);
  for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1], `day ${i}`);
});
