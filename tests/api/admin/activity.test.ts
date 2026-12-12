/**
 * Action: an admin opens Recent activity (GET /api/admin/activity
 * ?who=&mode=&before=): a page of everything played (drafts saved as games,
 * the daily puzzles, finished group games, Franchise signings), newest first, each with its GM's
 * name and whether they're a person, an admin or an AI GM.
 *
 * The feed covers every game in the database and other API files run at the
 * same time, so each test saves its games at a random moment years in the
 * past and asks for the page just older than them (`before`): the first rows
 * are then the test's own. Refusing non-admins is tested in
 * tests/api/guards/admin.test.ts.
 */
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { franchisePlayers } from "@/domain/modes/franchise";
import { ACTIVITY_PAGE_SIZE, type ActivityPage } from "@/domain/site/activityFeed";
import { errorOf, uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { addGames, getAs, newAdmin, newPlayer, removeAdmins } from "../../helpers/adminCronApi";

useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/admin/activity/route"));
});
after(removeAdmins);

/** A moment no other test saves games at: a random minute between 1995 and 2005. */
const quietMoment = () => new Date(Date.UTC(1995, 0, 1) + Math.floor(Math.random() * 5_000_000) * 60_000);
const iso = (t: number) => new Date(t).toISOString();
/** The day's Daily Draft pool (Eastern) at a moment. */
const dailyPoolAt = (t: number) => dailyTheme(new Date(t)).theme.id;
const MIN = 60_000;

const activity = (admin: TestPlayer, query: string) => GET(getAs(`/api/admin/activity?${query}`, admin));
const page = async (res: Response) => {
  assert.equal(res.status, 200);
  return (await res.json()) as ActivityPage;
};

test("an admin gets the saved games older than the cursor, newest first, each with its GM's name and kind", async () => {
  const tag = uniqueTag();
  const admin = await newAdmin(`Admin ${tag}`);
  const person = await newPlayer(`Person ${tag}`);
  // A day whose Daily Draft isn't Modern Day, so the Standard game below isn't that day's Daily Draft.
  let at = +quietMoment();
  while (dailyPoolAt(at) === "modern-day") at = +quietMoment();
  const [cpuGame, adminGame, h2hGame] = await addGames([
    {
      user_id: person.id,
      played_at: iso(at),
      mode: "cpu",
      category: "modern-day",
      cpu_tier: "starter",
      series_result: "4-2",
      user_won: false,
      user_avg_rating: 81.26,
      cpu_avg_rating: 79.04,
      rating_change: -12,
    },
    { user_id: admin.id, played_at: iso(at - MIN), mode: "blacktop", category: "all-time", challenge_week: "2001-W05" },
    { user_id: person.id, played_at: iso(at - 2 * MIN), mode: "pvp_async", opponent_name: `Rival ${tag}` },
  ]);

  const { games } = await page(await activity(admin, `before=${iso(at + 1)}`));

  // Each GM's look: the practice kit their account was given (src/domain/progression/practiceKits).
  for (const g of games.slice(0, 3)) assert.match(g.avatar ?? "", /^style:\{"d" ?: ?"[a-z]+"\}$/);
  assert.deepEqual(games.slice(0, 3), [
    {
      id: cpuGame,
      at: games[0].at,
      userId: person.id,
      name: `Person ${tag}`,
      avatar: games[0].avatar,
      who: "person",
      mode: "cpu",
      pool: "modern-day",
      opponent: `CPU (${DIFFICULTY_LABELS.starter})`,
      won: false,
      score: "2-4",
      teamRating: 81.3,
      oppRating: 79,
      ratingChange: -12,
      weekly: false,
      daily: false,
      detail: null,
      href: `/game/${cpuGame}`,
    },
    {
      id: adminGame,
      at: games[1].at,
      userId: admin.id,
      name: `Admin ${tag}`,
      avatar: games[1].avatar,
      who: "admin",
      mode: "blacktop",
      pool: "all-time",
      opponent: "CPU",
      won: true,
      score: "4-2",
      teamRating: 80,
      oppRating: 78,
      ratingChange: null,
      weekly: true,
      daily: false,
      detail: null,
      href: `/game/${adminGame}`,
    },
    {
      id: h2hGame,
      at: games[2].at,
      userId: person.id,
      name: `Person ${tag}`,
      avatar: games[2].avatar,
      who: "person",
      mode: "pvp_async",
      pool: "modern-day",
      opponent: `Rival ${tag}`,
      won: true,
      score: "4-2",
      teamRating: 80,
      oppRating: 78,
      ratingChange: null,
      weekly: false,
      daily: false,
      detail: null,
      href: `/game/${h2hGame}`,
    },
  ]);
  assert.deepEqual(
    games.slice(0, 3).map((g) => Date.parse(g.at)),
    [at, at - MIN, at - 2 * MIN],
  );
});

test("a Standard game on that day's Daily Draft pool is marked daily; a weekly or other-mode game on it isn't", async () => {
  const admin = await newAdmin();
  const person = await newPlayer(`Person ${uniqueTag()}`);
  const at = +quietMoment();
  const pool = dailyPoolAt(at);
  const [daily, weekly, blacktop] = await addGames([
    { user_id: person.id, played_at: iso(at), mode: "cpu", category: pool },
    { user_id: person.id, played_at: iso(at - MIN), mode: "cpu", category: pool, challenge_week: "2001-W05" },
    { user_id: person.id, played_at: iso(at - 2 * MIN), mode: "blacktop", category: pool },
  ]);

  const { games } = await page(await activity(admin, `before=${iso(at + 1)}`));

  assert.deepEqual(
    games.slice(0, 3).map((g) => [g.id, g.daily]),
    [
      [daily, true],
      [weekly, false],
      [blacktop, false],
    ],
  );
});

test("mode=h2h shows only head-to-head games", async () => {
  const admin = await newAdmin();
  const person = await newPlayer(`Person ${uniqueTag()}`);
  const at = +quietMoment();
  const [, h2hGame] = await addGames([
    { user_id: person.id, played_at: iso(at), mode: "cpu" },
    { user_id: person.id, played_at: iso(at - MIN), mode: "pvp_live" },
    { user_id: person.id, played_at: iso(at - 2 * MIN), mode: "deficit" },
  ]);

  const { games } = await page(await activity(admin, `mode=h2h&before=${iso(at + 1)}`));

  assert.deepEqual(
    games.filter((g) => g.userId === person.id).map((g) => g.id),
    [h2hGame],
  );
});

test("mode=puzzles shows the daily puzzles, each from its own table, newest first, and no drafts", async () => {
  const { admin: db } = useLocalStack();
  const admin = await newAdmin();
  const name = `Person ${uniqueTag()}`;
  const person = await newPlayer(name);
  const at = +quietMoment();
  const day = iso(at).slice(0, 10);
  await addGames([{ user_id: person.id, played_at: iso(at - MIN / 2), mode: "cpu" }]);
  const inserts = [
    db.from("rescue_job_results").insert({
      day,
      user_id: person.id,
      moves: [3, -1],
      won: true,
      series_result: "4-1",
      team_score: 82.1,
      cpu_score: 80,
      created_at: iso(at),
    }),
    db
      .from("higher_lower_runs")
      .insert({ user_id: person.id, daily: false, day, seed: uniqueTag(), streak: 9, created_at: iso(at - MIN) }),
    db.from("beat_number_results").insert({
      day,
      user_id: person.id,
      picks: [1, 2, 3, 4, 5],
      cost: 18,
      won: false,
      series_result: "4-3",
      par: 20,
      created_at: iso(at - 2 * MIN),
    }),
  ];
  for (const res of await Promise.all(inserts)) assert.equal(res.error, null);

  const { games } = await page(await activity(admin, `mode=puzzles&before=${iso(at + 1)}`));

  assert.deepEqual(
    games.filter((g) => g.userId === person.id).map((g) => [g.mode, g.won, g.score, g.name]),
    [
      ["rescue-job", true, "4-1", name],
      ["higher-lower", null, "streak 9", name],
      ["beat-the-number", false, "3-4", name],
    ],
  );
});

test("mode=groups shows a finished group game once for each person in it, with their place, and no CPU seats", async () => {
  const { admin: db } = useLocalStack();
  const admin = await newAdmin();
  const tag = uniqueTag();
  const host = await newPlayer(`Host ${tag}`);
  const other = await newPlayer(`Other ${tag}`);
  const at = +quietMoment();
  const { data, error } = await db
    .from("group_matches")
    .insert({
      code: tag.slice(0, 6).toUpperCase(),
      category: "modern-day",
      mode: "sealed-list",
      size: 3,
      status: "done",
      host_id: host.id,
      host_name: "Host",
      last_move_at: iso(at),
    })
    .select("id")
    .single();
  assert.equal(error, null);
  const id = (data as { id: string }).id;
  const seats: Record<string, unknown>[] = [
    { match_id: id, user_id: host.id, name: "Host", place: 2, rating_change: -4, cpu: false },
    { match_id: id, user_id: other.id, name: "Other", place: 1, rating_change: 6, cpu: false },
    { match_id: id, user_id: `cpu-pro-${randomUUID()}`, name: "CPU", place: 3, rating_change: null, cpu: true },
  ];
  for (const seat of seats) assert.equal((await db.from("group_members").insert(seat)).error, null);

  const { games } = await page(await activity(admin, `mode=groups&before=${iso(at + 1)}`));

  const mine = games.filter((g) => g.href === `/group/${id}`);
  assert.deepEqual(
    mine.map((g) => [g.userId, g.mode, g.score, g.won, g.ratingChange]).sort(),
    [
      [host.id, "group:sealed-list", "2nd of 3", false, -4],
      [other.id, "group:sealed-list", "1st of 3", true, 6],
    ].sort(),
  );
});

test("mode=franchise shows each player claimed off the board, with what was paid; open and dropped lots don't show", async () => {
  const { admin: db } = useLocalStack();
  const admin = await newAdmin();
  const name = `Person ${uniqueTag()}`;
  const person = await newPlayer(name);
  const at = +quietMoment();
  const month = iso(at).slice(0, 7);
  const kobe = franchisePlayers().find((p) => p.season) ?? franchisePlayers()[0];
  const lot = (over: Record<string, unknown>) => ({
    month,
    slot: 900 + Math.floor(Math.random() * 1_000_000),
    tier: "star",
    player_id: kobe.id,
    season: kobe.season ?? null,
    start_price: 20,
    listed_at: iso(at - 60 * MIN),
    ...over,
  });
  const { data, error } = await db
    .from("franchise_lots")
    .insert([
      lot({ claimed_by: person.id, claimed_at: iso(at), price_paid: 13 }),
      lot({ dropped_at: iso(at - MIN) }),
      lot({ tier: "bench" }),
    ])
    .select("id");
  assert.equal(error, null);
  const [signed, dropped, open] = (data as { id: string }[]).map((r) => r.id);

  try {
    const { games } = await page(await activity(admin, `mode=franchise&before=${iso(at + 1)}`));
    const ids = games.map((g) => g.id);
    assert.ok(!ids.includes(`franchise:${dropped}`) && !ids.includes(`franchise:${open}`));
    const row = games.find((g) => g.id === `franchise:${signed}`);
    assert.deepEqual(row && [row.userId, row.name, row.mode, row.score, row.won, row.detail, row.href], [
      person.id,
      name,
      "franchise",
      "$13",
      null,
      `signed ${kobe.season ?? kobe.era} ${kobe.name} (${kobe.rating}, star) · ${month}`,
      "/franchise",
    ]);

    // Puzzles don't read the board; everything does.
    const puzzles = await page(await activity(admin, `mode=puzzles&before=${iso(at + 1)}`));
    assert.ok(!puzzles.games.some((g) => g.id === `franchise:${signed}`));
    const all = await page(await activity(admin, `before=${iso(at + 1)}`));
    assert.ok(all.games.some((g) => g.id === `franchise:${signed}`));
  } finally {
    // The open lot would otherwise sit on that month's board.
    await db.from("franchise_lots").delete().in("id", [signed, dropped, open]);
  }
});

test("a full page returns the page size and points to the next page with its oldest game's time", async () => {
  const admin = await newAdmin();
  const person = await newPlayer(`Person ${uniqueTag()}`);
  const at = +quietMoment();
  const ids = await addGames(
    Array.from({ length: ACTIVITY_PAGE_SIZE + 1 }, (_, i) => ({ user_id: person.id, played_at: iso(at - i * MIN) })),
  );

  const { games, next } = await page(await activity(admin, `who=people&before=${iso(at + 1)}`));

  assert.deepEqual(
    games.map((g) => g.id),
    ids.slice(0, ACTIVITY_PAGE_SIZE),
  );
  assert.equal(Date.parse(next!), at - (ACTIVITY_PAGE_SIZE - 1) * MIN);
});

test("an unknown audience is refused (400)", async () => {
  const admin = await newAdmin();
  assert.deepEqual(await errorOf(await activity(admin, "who=robots")), { status: 400, error: "Unknown audience." });
});

test("an unknown mode is refused (400)", async () => {
  const admin = await newAdmin();
  assert.deepEqual(await errorOf(await activity(admin, "mode=quidditch")), { status: 400, error: "Unknown mode." });
});

test("a cursor that isn't a time is refused (400)", async () => {
  const admin = await newAdmin();
  assert.deepEqual(await errorOf(await activity(admin, "before=yesterday")), { status: 400, error: "Bad cursor." });
});

test("a head-to-head game shows the mode its match was played in, not how it was saved", async () => {
  const tag = uniqueTag();
  const admin = await newAdmin(`Admin ${tag}`);
  const person = await newPlayer(`Person ${tag}`);
  const rival = await newPlayer(`Rival ${tag}`);
  const at = +quietMoment();
  const { admin: db } = useLocalStack();
  const { error } = await db.from("matches").insert({
    code: `T${tag}`.slice(0, 12).toUpperCase(),
    category: "modern-day",
    mode: "stock-market",
    format: "rounds",
    status: "done",
    host_id: person.id,
    host_name: `Person ${tag}`,
    guest_id: rival.id,
    guest_name: `Rival ${tag}`,
    last_move_at: iso(at - 30_000),
  });
  assert.equal(error, null, error?.message);
  const [game] = await addGames([
    { user_id: person.id, played_at: iso(at), mode: "pvp_async", opponent_name: `Rival ${tag}` },
  ]);

  const { games } = await page(await activity(admin, `before=${iso(at + 1)}`));

  assert.equal(games[0].id, game);
  assert.equal(games[0].mode, "stock-market");
});
