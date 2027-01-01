/**
 * Journey: "beat my lineup" challenge links. After a draft, the result's main button, "Challenge a friend", saves
 * the draft's pool and result as a challenge (signed in, or as a guest) and copies the link. Anyone who opens
 * /challenge/<id> can take it (a guest with a name for the board), plays /draft?beatMyLineup=<id> (the same ten
 * players) to the result, and lands on the challenge's board, where the maker and every try are ranked. A player
 * who has already taken it sees they're on the board; a malformed challenge id in the draft link goes home.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_POOL } from "@/domain/types";
import { CHALLENGE_GUEST_NAME } from "@/domain/pvp/lineupChallenge";
import {
  appUrl,
  assertNoPageErrors,
  BASE_URL,
  dismissToasts,
  useBrowser,
  visitorPage,
  type JourneyPage,
} from "../../../helpers/journey";
import { textOf } from "../../../helpers/journeyPages";
import { uniqueTag } from "../../../helpers/localSupabase";
import { playToResult, savedSeriesResult } from "../../../helpers/playDraft";
import {
  attemptsAt,
  challengesBy,
  challengesNamed,
  eventually,
  lineupChallengeBy,
  playerWith,
} from "../../../helpers/journeyFlows";

const browser = useBrowser();

/** Plays a standard draft to its result, then taps "Challenge a friend" and waits for the link to be copied. */
async function challengeFromResult(jp: JourneyPage, label: string) {
  await jp.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE_URL });
  await jp.page.goto(appUrl(`/draft?category=${DEFAULT_POOL}`));
  const played = await playToResult(jp, label);
  await dismissToasts(jp.page);
  await jp.page.getByRole("button", { name: /Challenge a friend/ }).click();
  await jp.page.getByRole("button", { name: /Link copied/ }).waitFor();
  return played;
}

/** Opens a challenge, takes it (typing `name` first when given, as a guest), and plays it to the result. */
async function takeChallenge(jp: JourneyPage, challengeId: string, label: string, name?: string) {
  await jp.page.goto(appUrl(`/challenge/${challengeId}`));
  await jp.page.getByText("challenged you").waitFor();
  if (name !== undefined) await jp.page.getByLabel("Your name on the board").fill(name);
  await jp.page.getByRole("button", { name: /Take the challenge/ }).click();
  await jp.page.waitForURL((u) => u.pathname === "/draft" && u.searchParams.get("beatMyLineup") === challengeId);
  return playToResult(jp, label);
}

test("a signed-in player makes a challenge from the result: its pool and result are stored as theirs, and the link is copied", async () => {
  const { jp, id, name } = await playerWith(browser(), { path: "/" });
  const played = await challengeFromResult(jp, "Challenge maker");
  const [challenge] = await eventually(
    () => challengesBy(id),
    (rows) => rows.length === 1,
    "one challenge made",
  );
  assert.equal(challenge.creator_name, name);
  assert.equal(challenge.pool.length, 10, "the draft's ten players");
  assert.equal(challenge.creator_series.winner === "user", played.won, played.headline);
  const copied = await jp.page.evaluate(() => navigator.clipboard.readText());
  assert.ok(copied.endsWith(appUrl(`/challenge/${challenge.id}`)), copied);
  assertNoPageErrors(jp, "make a challenge");
  await jp.context.close();
});

test("a guest makes a challenge too: no account needed, saved under the guest name", async () => {
  const jp = await visitorPage(browser());
  const tag = uniqueTag();
  await jp.page.goto(appUrl("/"));
  // The name a guest gave on a challenge page is remembered and used for their own challenges.
  await jp.page.evaluate((n) => localStorage.setItem("cgm-guest-name", n), tag);
  await challengeFromResult(jp, "Guest maker");
  const [challenge] = await eventually(
    () => challengesNamed(tag),
    (rows) => rows.length === 1,
    "the guest's challenge",
  );
  assert.equal(challenge.creator_id, null);
  assertNoPageErrors(jp, "guest challenge");
  await jp.context.close();
});

test("a player takes a challenge: same pool, their try on its board, both shown ranked to them and the maker", async () => {
  const maker = await playerWith(browser(), { path: "/" });
  const challengeId = await lineupChallengeBy(maker.id, maker.name);
  const taker = await playerWith(browser(), { path: "/" });
  const played = await takeChallenge(taker.jp, challengeId, "Challenge taker");

  const [attempt] = await eventually(
    () => attemptsAt(challengeId),
    (rows) => rows.length === 1,
    "the try is saved",
  );
  assert.equal(attempt.user_id, taker.id);
  assert.equal(attempt.name, taker.name);
  assert.equal(
    savedSeriesResult([attempt.series.userWins, attempt.series.cpuWins]),
    savedSeriesResult(played.score),
    played.headline,
  );

  await dismissToasts(taker.jp.page);
  await taker.jp.page.getByRole("link", { name: /See the challenge board/ }).click();
  await taker.jp.page.getByText("You're on the board.", { exact: false }).waitFor();
  for (const jp of [taker.jp, maker.jp]) {
    if (jp === maker.jp) await jp.page.goto(appUrl(`/challenge/${challengeId}`));
    await jp.page.getByText(taker.name, { exact: false }).first().waitFor();
    const text = await textOf(jp, "main");
    assert.ok(text.includes(maker.name) && text.includes(taker.name), `both on the board: ${text}`);
    assert.equal(await jp.page.getByRole("button", { name: /Take the challenge/ }).count(), 0);
  }
  assertNoPageErrors(taker.jp, "take a challenge");
  assertNoPageErrors(maker.jp, "maker sees the board");
  await taker.jp.context.close();
  await maker.jp.context.close();
});

test("a guest takes a challenge under the name they typed, and a guest who types none is the guest name", async () => {
  const maker = await playerWith(browser(), { path: "/" });
  const challengeId = await lineupChallengeBy(maker.id, maker.name);
  const tag = uniqueTag();
  for (const name of [tag, ""]) {
    const guest = await visitorPage(browser());
    await takeChallenge(guest, challengeId, `Guest taker ${name || "(no name)"}`, name);
    assertNoPageErrors(guest, "guest takes a challenge");
    await guest.context.close();
  }
  const tries = await eventually(
    () => attemptsAt(challengeId),
    (rows) => rows.length === 2,
    "both guests' tries",
  );
  assert.deepEqual(
    tries.map((t) => [t.user_id, t.name]),
    [
      [null, tag],
      [null, CHALLENGE_GUEST_NAME],
    ],
  );
  await maker.jp.context.close();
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
