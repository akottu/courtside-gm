/**
 * Journey: the home page (/), a shared result (/share) and the standard
 * draft's results page (/results).
 *
 * / has no invalid path (it reads no input). Its sad path: the page is built on
 * the server and cached for a minute, so the browser can open it in a later hour
 * than it was built in; the page must still take over without an error. /share has no sad path (it's a
 * public card for anyone with the link). /results has no invalid path (it
 * reads no input, only the game in progress); its happy path, reaching it at
 * the end of a draft, is in the play-and-save journeys.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { categoryName } from "@/domain/simulation/stats";
import type { Player } from "@/domain/types";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, visitorPage } from "../../../helpers/journey";
import { textOf, visitorOn } from "../../../helpers/journeyPages";

const browser = useBrowser();
const PLAYERS = playersData as Player[];

test("/ shows a visitor the pitch, a way to play, and today's Daily Draft pool", async () => {
  const before = dailyTheme(new Date()).theme.name;
  const jp = await visitorOn(browser(), "/");
  await jp.page.getByRole("heading", { level: 1, name: /Draft your squad\.\s*Outsmart the market\./ }).waitFor();
  await jp.page.getByRole("heading", { name: /Daily Draft/i }).waitFor();
  const after = dailyTheme(new Date()).theme.name;
  const text = await textOf(jp, "main");
  assert.ok(text.includes(before) || text.includes(after), `shows today's theme (${before})`);
  assert.equal(await jp.page.getByRole("heading", { name: /Missions/i }).count(), 0);
  assertNoPageErrors(jp, "/");
  await jp.context.close();
});

test("/ shows a signed-in player their own missions", async () => {
  const jp = await signedInPage(browser(), "Home GM");
  await jp.page.getByRole("heading", { name: /Missions/i }).waitFor();
  assertNoPageErrors(jp, "/ signed in");
  await jp.context.close();
});

test(
  "/ built in an earlier hour than the browser opens it takes over without an error",
  { todo: "violations.md: the home page fails to hydrate when it was built in an earlier hour" },
  async () => {
    // Starting state: the cached page was built now; the browser's clock is an hour on.
    const jp = await visitorPage(browser());
    await jp.page.clock.install({ time: new Date(Date.now() + 60 * 60 * 1000) });
    await jp.page.goto(appUrl("/"));
    await jp.page.getByRole("heading", { level: 1, name: /Draft your squad\.\s*Outsmart the market\./ }).waitFor();
    await jp.page.waitForLoadState("networkidle");
    assertNoPageErrors(jp, "home page an hour after it was built");
    await jp.context.close();
  },
);

test("/share shows a shared result: the score, the pool, the opponent and the lineup", async () => {
  const lineup = PLAYERS.slice(0, 5);
  const q = new URLSearchParams({ k: "result", w: "1", s: "4-1", o: "CPU", c: "modern-day" });
  q.set("p", lineup.map((p) => p.id).join(","));
  const jp = await visitorOn(browser(), `/share?${q}`);
  await jp.page.getByText("Won 4-1").waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, new RegExp(`${categoryName("modern-day")} · vs CPU`, "i"));
  for (const p of lineup) assert.ok(text.includes(p.name.split(" ").slice(-1)[0]), `lineup shows ${p.name}`);
  assert.match(await jp.page.title(), /Won 4-1 vs CPU on Courtside GM/);
  await jp.page.getByRole("heading", { name: "Think you can beat that?" }).waitFor();
  assertNoPageErrors(jp, "/share");
  await jp.context.close();
});

test("/share with made-up player ids and no kind shows the plain invite, with no lineup", async () => {
  const jp = await visitorOn(browser(), "/share?k=nonsense&p=abc,99999999&s=%3Cb%3E");
  await jp.page.getByRole("heading", { name: "Think you can beat that?" }).waitFor();
  const text = await textOf(jp, "main");
  assert.doesNotMatch(text, /Won|Lost|<b>/);
  assertNoPageErrors(jp, "/share bad params");
  await jp.context.close();
});

test(
  "/share with no result to show has the site's name as its title, once",
  { todo: "violations.md: /share's plain title reads 'Courtside GM | Courtside GM'" },
  async () => {
    const jp = await visitorOn(browser(), "/share?k=nonsense");
    await jp.page.getByRole("heading", { name: "Think you can beat that?" }).waitFor();
    assert.equal(await jp.page.title(), "Courtside GM");
    await jp.context.close();
  },
);

test("/share with made-up player ids in a result leaves them out of the lineup", async () => {
  const real = PLAYERS[0];
  const jp = await visitorOn(browser(), `/share?k=result&w=0&s=2-4&p=abc,99999999,${real.id}`);
  await jp.page.getByText("Lost 2-4").waitFor();
  const shown = await jp.page.locator("main .grid-cols-5 > div").count();
  assert.equal(shown, 1);
  assertNoPageErrors(jp, "/share bad ids");
  await jp.context.close();
});

test("/results with no game in progress goes back to the home page", async () => {
  const jp = await visitorOn(browser(), "/results");
  await jp.page.waitForURL((u) => u.pathname === "/");
  await jp.page.getByRole("heading", { level: 1, name: /Draft your squad/ }).waitFor();
  assertNoPageErrors(jp, "/results");
  await jp.context.close();
});
