/**
 * Journey: a guest's first visit (src/domain/draft/firstDraft). The home page sends someone who has never been
 * here straight into a first draft, before any of its own JavaScript loads (FirstVisitGate), (the 50 greatest, a Pro CPU) with no popups, a line of coaching above the board
 * that follows the bidding, and at the end a result that points to running it back and today's draft. After that
 * first look the home page stays the home page.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser, visitorPage } from "../../../helpers/journey";
import { playToResult } from "../../../helpers/playDraft";
import { FIRST_DRAFT_CPU, FIRST_DRAFT_POOL } from "@/domain/draft/firstDraft";

const browser = useBrowser();

test("a first-time guest lands in a coached first draft, with no popups, and comes back to the home page", async () => {
  const jp = await visitorPage(browser(), { onboarded: false });
  await jp.page.goto(appUrl("/"));
  await jp.page.waitForURL(/\/draft\?/);
  const url = new URL(jp.page.url());
  assert.deepEqual(
    [url.searchParams.get("category"), url.searchParams.get("diff"), url.searchParams.get("first")],
    [FIRST_DRAFT_POOL, FIRST_DRAFT_CPU, "1"],
  );
  const coach = jp.page.getByRole("status").filter({ hasText: /Your first draft/i });
  await coach.waitFor();
  assert.equal(await jp.page.getByRole("dialog").count(), 0, "no welcome or how-to-play popup");

  // One bid: the coaching moves on to who got him.
  await jp.page.getByRole("button", { name: "5", exact: true }).click();
  await jp.page.getByRole("button", { name: /^Bid \$5$/ }).click();
  await jp.page
    .getByRole("status")
    .filter({ hasText: /Signed ·|The CPU got|Tied for|Nobody wanted|Where does/i })
    .waitFor();

  // The next visit to the home page is the home page.
  await jp.page.goto(appUrl("/"));
  await jp.page.getByRole("heading", { level: 1, name: /Draft your squad/ }).waitFor();
  assert.equal(new URL(jp.page.url()).pathname, "/");
  assertNoPageErrors(jp, "first visit");
  await jp.context.close();
});

test("a first draft played to the end shows how it went and where to go next", async () => {
  const jp = await visitorPage(browser(), { onboarded: false });
  await jp.page.goto(appUrl("/"));
  await jp.page.waitForURL(/\/draft\?/);
  const played = await playToResult(jp, "First draft");
  const card = jp.page.getByRole("region", { name: /^(Champions|So close|Not this time|Swept)/ });
  await card.waitFor();
  const won = /WIN/.test(played.headline);
  assert.match(
    (await card.getByRole("heading").textContent()) ?? "",
    won ? /^Champions/ : /So close|Not this time|Swept/,
  );
  assert.ok((await card.getByRole("listitem").count()) >= 4, "a box per game of the series");
  await card.getByRole("button", { name: "Run it back" }).waitFor();
  await card.getByRole("button", { name: "Today's draft" }).waitFor();
  await card.getByRole("button", { name: /Sign in with Google/ }).waitFor();
  assertNoPageErrors(jp, "first draft result");
  await jp.context.close();
});

test("a first visit from a link keeps the link's query (utm_source…) on its way into the first draft", async () => {
  const jp = await visitorPage(browser(), { onboarded: false });
  await jp.page.goto(appUrl("/?utm_source=reddit"));
  await jp.page.waitForURL(/\/draft\?/);
  const url = new URL(jp.page.url());
  assert.equal(url.searchParams.get("utm_source"), "reddit");
  assert.equal(url.searchParams.get("first"), "1");
  await jp.page
    .getByRole("status")
    .filter({ hasText: /Your first draft/i })
    .waitFor();
  assertNoPageErrors(jp, "first visit from a link");
  await jp.context.close();
});

test("a guest who has been here before gets the home page, not a draft", async () => {
  const jp = await visitorPage(browser());
  await jp.page.goto(appUrl("/"));
  await jp.page.getByRole("heading", { level: 1, name: /Draft your squad/ }).waitFor();
  // Give a move that was going to happen time to start.
  await jp.page.waitForTimeout(2_000);
  assert.equal(new URL(jp.page.url()).pathname, "/");
  assertNoPageErrors(jp, "returning guest");
  await jp.context.close();
});
