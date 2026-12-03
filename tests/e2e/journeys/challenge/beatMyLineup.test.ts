/**
 * Journey: "beat my lineup" challenge links. A player who just finished a
 * draft makes a challenge from the result screen ("Challenge a friend": the
 * draft's pool and their result are stored, the link is copied). Another
 * player opens /challenge/<id>, accepts, plays /draft?beatMyLineup=<id> (the
 * same ten players) to the result, and the challenge then shows both results
 * side by side, to them and to its maker. A challenge someone already took
 * shows its result to anyone else, with no way to accept it; a malformed
 * challenge id in the draft link goes home.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_POOL } from "@/domain/types";
import { appUrl, assertNoPageErrors, BASE_URL, useBrowser } from "../../../helpers/journey";
import { textOf } from "../../../helpers/journeyPages";
import { playToResult, savedSeriesResult } from "../../../helpers/playDraft";
import { challengeRow, challengesBy, lineupChallengeBy, playerWith, eventually } from "../../../helpers/journeyFlows";
import { useLocalStack } from "../../../helpers/localSupabase";

const browser = useBrowser();

test("a player who just finished a draft makes a challenge from the result: its pool and their result are stored, and the link is copied", async () => {
  const { jp, id, name } = await playerWith(browser(), { path: "/" });
  await jp.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE_URL });
  await jp.page.goto(appUrl(`/draft?category=${DEFAULT_POOL}`));
  const played = await playToResult(jp, "Challenge maker");
  await jp.page.getByRole("button", { name: /Challenge a friend/ }).click();
  await jp.page.getByRole("button", { name: "Link copied! Tap to copy again" }).waitFor();

  const [challenge] = await eventually(
    () => challengesBy(id),
    (rows) => rows.length === 1,
    "one challenge made",
  );
  const { data, error } = await useLocalStack()
    .admin.from("challenges")
    .select("creator_name, category, pool, creator_series")
    .eq("id", challenge.id)
    .single();
  assert.equal(error, null);
  assert.equal(data!.creator_name, name);
  assert.equal(data!.category, DEFAULT_POOL);
  assert.equal((data!.pool as number[]).length, 10, "the draft's ten players");
  const series = data!.creator_series as { winner: string; userWins: number; cpuWins: number };
  assert.equal(series.winner === "user", played.won, played.headline);
  assert.equal(challenge.completed_at, null);
  const copied = await jp.page.evaluate(() => navigator.clipboard.readText());
  assert.equal(copied, appUrl(`/challenge/${challenge.id}`));
  assertNoPageErrors(jp, "make a challenge");
  await jp.context.close();
});

test(
  "a second player accepts a challenge, plays the same pool to the result, and both see the two results side by side",
  { todo: "violations.md: a Beat my lineup challenge with a player outside players.json sends the taker home" },
  async () => {
    const maker = await playerWith(browser(), { path: "/" });
    const challengeId = await lineupChallengeBy(maker.id, maker.name);
    const taker = await playerWith(browser(), { path: `/challenge/${challengeId}` });
    await taker.jp.page.getByText("challenged you").waitFor();
    await taker.jp.page.getByRole("button", { name: "Accept Challenge" }).click();
    await taker.jp.page.waitForURL(
      (u) => u.pathname === "/draft" && u.searchParams.get("beatMyLineup") === challengeId,
    );
    const played = await playToResult(taker.jp, "Challenge taker");

    const row = await eventually(
      () => challengeRow(challengeId),
      (r) => r.completed_at !== null,
      "the challenge is completed",
    );
    assert.equal(row.challenger_id, taker.id);
    assert.equal(row.challenger_name, taker.name);
    const { winner, userWins, cpuWins } = row.challenger_series!;
    assert.equal(winner === "user", played.won, played.headline);
    assert.equal(savedSeriesResult([userWins, cpuWins]), savedSeriesResult(played.score), played.headline);
    const takerRecord = `${played.won ? "W" : "L"} ${userWins}-${cpuWins}`;

    await taker.jp.page.getByRole("link", { name: /See challenge results/ }).click();
    for (const jp of [taker.jp, maker.jp]) {
      if (jp === maker.jp) await jp.page.goto(appUrl(`/challenge/${challengeId}`));
      await jp.page.getByText("Challenge Result", { exact: true }).waitFor();
      const text = await textOf(jp, "main");
      assert.match(text, new RegExp(`${maker.name}.*W 4-1`));
      assert.ok(text.includes(taker.name) && text.includes(takerRecord), `${taker.name} ${takerRecord} in: ${text}`);
      assert.equal(await jp.page.getByRole("button", { name: "Accept Challenge" }).count(), 0);
    }
    assertNoPageErrors(taker.jp, "take a challenge");
    assertNoPageErrors(maker.jp, "maker sees the result");
    await taker.jp.context.close();
    await maker.jp.context.close();
  },
);

test("a challenge someone already took shows its result to a third player, with no way to accept it", async () => {
  const maker = await playerWith(browser(), { path: "/" });
  const challengeId = await lineupChallengeBy(maker.id, maker.name);
  const first = await playerWith(browser(), { path: "/" });
  const done = await useLocalStack()
    .admin.from("challenges")
    .update({
      challenger_id: first.id,
      challenger_name: first.name,
      challenger_series: { winner: "cpu", userWins: 2, cpuWins: 4, games: [] },
      challenger_team_rating: 65,
      completed_at: new Date().toISOString(),
    })
    .eq("id", challengeId)
    .select("id");
  assert.equal(done.data?.length, 1, done.error?.message);
  const third = await playerWith(browser(), { path: `/challenge/${challengeId}` });
  await third.jp.page.getByRole("heading", { name: `${maker.name} wins!` }).waitFor();
  assert.match(await textOf(third.jp, "main"), /L 2-4/);
  assert.equal(await third.jp.page.getByRole("button", { name: "Accept Challenge" }).count(), 0);
  assert.equal((await challengeRow(challengeId)).challenger_id, first.id);
  assertNoPageErrors(third.jp, "taken challenge");
  for (const p of [maker, first, third]) await p.jp.context.close();
});

test("a challenge draft link with a malformed or unknown challenge id goes home without a draft", async () => {
  const { jp } = await playerWith(browser(), { path: "/" });
  for (const id of ["not-a-uuid", "00000000-0000-4000-8000-000000000000"]) {
    await jp.page.goto(appUrl(`/draft?beatMyLineup=${id}`));
    await jp.page.waitForURL((u) => u.pathname === "/");
    assert.equal(await jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).count(), 0, id);
  }
  assertNoPageErrors(jp, "bad challenge id");
  await jp.context.close();
});
