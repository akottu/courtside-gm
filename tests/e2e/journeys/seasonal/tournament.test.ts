/**
 * Journey: the Weekly Tournament's bid list on /tournament (SealedListForm),
 * before it's sent. What a player types into a bid box is kept to a whole
 * number of dollars within the budget, and nothing is sent until they lock
 * the list in.
 *
 * Not covered here: entering, re-entering and the closed-tournament refusal.
 * The page always works on the real current week (the server reads the clock
 * and the page can't be pointed at another week), and every entry takes one
 * of that shared week's CPU places for good: the eighth human entry closes and
 * plays out the real week's tournament, after which every later run would
 * find it closed. Those paths are covered through the route with a week of
 * each test's own (tests/api/tournament/enter.test.ts). The signed-in and
 * visitor views of the page: tests/e2e/journeys/pages/play.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { STARTING_BUDGET } from "@/domain/types";
import { assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { playerWith } from "../../../helpers/journeyFlows";

const browser = useBrowser();

test("a bid typed over the budget, or with stray characters, is kept to whole dollars within the budget, and nothing is sent", async () => {
  const { jp } = await playerWith(browser(), { path: "/tournament" });
  const sent: string[] = [];
  jp.page.on("request", (r) => {
    if (r.url().includes("/api/tournament") && r.method() === "POST") sent.push(r.url());
  });
  await jp.page.getByText("Bid on every player at once.").waitFor();
  const box = jp.page.getByRole("textbox", { name: /^Bid on / }).first();
  for (const [typed, kept] of [
    ["99", String(STARTING_BUDGET)],
    ["-3x", "3"],
    // The dot is dropped too: "45", over the budget.
    ["4.5", String(STARTING_BUDGET)],
    ["abc", "0"],
  ] as const) {
    await box.fill(typed);
    assert.equal(await box.inputValue(), kept, `typed "${typed}"`);
  }
  await box.fill("7");
  await jp.page.getByText(/^Listed \$7 across/).waitFor();
  assert.deepEqual(sent, [], "nothing sent before locking in");
  assertNoPageErrors(jp, "bid list");
  await jp.context.close();
});
