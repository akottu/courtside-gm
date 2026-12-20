/**
 * Journey: the group-style games against CPUs, played through their screens
 * as far as one round: The Cut against seven CPU GMs (/the-cut, then the
 * group page), the Gauntlet's first round (/gauntlet) and the eight-GM
 * Playoff Run (/playoff-run, the draft and its bracket). Each shows the
 * player's result as stored.
 *
 * Each mode opens from the one before it (or is bought), so each player
 * here starts with the mode open (`openModes`, as a purchase leaves them).
 * Sad and invalid paths: n/a here. The pages take no input; a player without
 * the mode gets the locked-mode screen instead (not covered here), and
 * /the-cut's sign-in wall is in tests/e2e/journeys/pages/play.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import { openModes } from "../../../helpers/modes";
import { gamesOf, idInUrl, newGm, playRounds } from "../../../helpers/playMatch";
import type { GauntletState } from "@/domain/pvp/groupGauntlet";

const browser = useBrowser();

/** The Cut's stored state (a game of The Cut always has its elimination record). */
type CutState = GauntletState & { elimination: NonNullable<GauntletState["elimination"]> };

async function gauntletOf(groupId: string): Promise<CutState> {
  const { data, error } = await useLocalStack()
    .admin.from("group_matches")
    .select("gauntlet")
    .eq("id", groupId)
    .single();
  if (error) throw new Error(`group_matches: ${error.message}`);
  const g = (data as { gauntlet: GauntletState }).gauntlet;
  if (!g.elimination) throw new Error("this game of The Cut has no elimination record");
  return g as CutState;
}

test("a player plays round 1 of The Cut against seven CPUs: the standings show their team score and whether they were cut, as stored", async () => {
  // Starting state: a signed-in player with The Cut open, and their game of it against seven CPUs, made from /the-cut.
  const p = await newGm(browser());
  await openModes(p.id, "group-gauntlet");
  await p.jp.page.goto(appUrl("/the-cut"));
  await p.jp.page.getByRole("button", { name: "Play vs 7 CPUs" }).click();
  await p.jp.page.waitForURL(/\/group\/[0-9a-f-]{36}$/);
  const id = idInUrl(p.jp.page, "group");

  // Action: they play round 1's draft through (Play vs 7 CPUs opens it straight away).
  await playRounds(p, "bid", "The Cut round 1", p.jp.page.getByText("Round 1 locked in", { exact: true }), {
    vsCpu: true,
  });
  const score = (
    await p.jp.page.getByText("Power", { exact: true }).locator("xpath=preceding-sibling::p[1]").innerText()
  ).trim();
  await p.jp.page.getByRole("button", { name: "Standings", exact: true }).click();

  // Ending state: the round closes (the CPUs played it at once), and the standings show their row as stored.
  const g = await (async () => {
    for (let i = 0; i < 100; i++) {
      const g = await gauntletOf(id);
      if (g.elimination.results.some((r) => r.round === 1)) return g;
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error("round 1 never closed");
  })();
  const me = g.players.find((x) => x.userId === p.id)!;
  const log = me.log.find((l) => l.round === 1)!;
  assert.equal(score, (log.score ?? 0).toFixed(1), "the locked-in score isn't the stored one");
  assert.equal(g.players.length, 8);
  const row = p.jp.page
    .getByRole("listitem")
    .filter({ has: p.jp.page.getByText("You", { exact: true }) })
    .filter({ has: p.jp.page.getByLabel("Power by round") });
  await row.getByText(me.status === "out" ? "Cut in R1" : "Your turn", { exact: true }).waitFor({ timeout: 30_000 });
  // Round 1's box: its label ("R1") over the score.
  const round1 = row.getByLabel("Power by round").getByRole("button", { name: "Round 1", exact: true });
  assert.equal((await round1.locator("span").last().innerText()).trim(), score);
  const cut = g.elimination.results.find((r) => r.round === 1)!;
  assert.equal(cut.out.includes(p.id), me.status === "out");
  assertNoPageErrors(p.jp, "The Cut standings");
  await p.jp.context.close();
});

test("a signed-in player plays the Gauntlet's first round: the result and run line agree, and the round is saved as shown", async () => {
  // Starting state: a signed-in player with the Gauntlet open, on /gauntlet with no run yet.
  const p = await newGm(browser());
  await openModes(p.id, "gauntlet");
  await p.jp.page.goto(appUrl("/gauntlet"));

  // Action: start a run and play round 1 to its result.
  await p.jp.page.getByRole("button", { name: /Start a run$/ }).click();
  const seen = await playRounds(
    p,
    "bid",
    "Gauntlet round 1",
    p.jp.page.getByRole("heading", { level: 1, name: /^(ROUND 1 CLEARED|ELIMINATED) \d+-\d+$/ }),
    { vsCpu: true },
  );

  // Ending state: the result, the streak line that goes with it, and one saved game with that result.
  const won = seen.headline.startsWith("ROUND 1 CLEARED");
  const [a, b] = seen.headline
    .match(/(\d+)-(\d+)$/)!
    .slice(1)
    .map(Number);
  await p.jp.page.getByText(won ? "1 win in a row" : "Final streak: 0 wins", { exact: true }).waitFor();
  await p.jp.page.getByText(/^✓ Game saved$/).waitFor({ timeout: 30_000 });
  const games = await gamesOf(p.id);
  assert.equal(games.length, 1);
  assert.equal(games[0].mode, "gauntlet");
  assert.equal(games[0].user_won, won);
  assert.equal(games[0].series_result, `${Math.max(a, b)}-${Math.min(a, b)}`);
  assertNoPageErrors(p.jp, "Gauntlet round 1");
  await p.jp.context.close();
});

test("a signed-in player drafts the sixteen-GM Playoff Run and the bracket plays out: their finish is shown and saved", async () => {
  // Starting state: a signed-in player with Playoff Run open, opening /playoff-run (the draft starts on load).
  const p = await newGm(browser());
  await openModes(p.id, "playoff-run");
  await p.jp.page.goto(appUrl("/playoff-run"));

  // Action: they draft against the fifteen CPU GMs until the bracket's result.
  const seen = await playRounds(
    p,
    "bid",
    "Playoff Run",
    p.jp.page.getByRole("heading", {
      level: 1,
      name: /(CHAMPIONS! \d+-\d+ IN THE FINALS|^OUT IN THE [A-Z0-9 ]+ \d+-\d+)$/,
    }),
    { vsCpu: true },
  );

  // Ending state: the bracket is shown with their finish, and the run is saved with it.
  const champion = seen.headline.includes("CHAMPIONS!");
  await p.jp.page.getByRole("heading", { name: "The Bracket" }).waitFor();
  await p.jp.page
    .getByText(
      champion ? "You won the bracket!" : /^Eliminated in the (Round of 16|Quarterfinals|Semifinals|Finals) by /,
    )
    .waitFor();
  await p.jp.page.getByText(/^✓ Game saved$/).waitFor({ timeout: 30_000 });
  const games = await gamesOf(p.id);
  assert.equal(games.length, 1);
  assert.equal(games[0].mode, "playoff-run");
  assert.equal(games[0].user_won, champion);
  const outIn = seen.headline.replace(/^OUT IN THE /, "").replace(/ \d+-\d+$/, "");
  const roundsWon = champion ? 4 : ["ROUND OF 16", "QUARTERFINALS", "SEMIFINALS", "FINALS"].indexOf(outIn);
  assert.equal(games[0].series_result, `${roundsWon}-${champion ? 0 : 1}`);
  assertNoPageErrors(p.jp, "Playoff Run");
  await p.jp.context.close();
});
