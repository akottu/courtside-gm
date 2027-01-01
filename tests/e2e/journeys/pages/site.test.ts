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
import { uniqueTag } from "../../../helpers/localSupabase";
import { test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { categoryName } from "@/domain/simulation/stats";
import type { Player } from "@/domain/types";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, visitorPage } from "../../../helpers/journey";
import { textOf, visitorOn } from "../../../helpers/journeyPages";
import { PREVIEW_TITLE } from "@/app/_shared/seo";

const browser = useBrowser();
const PLAYERS = playersData as Player[];

test("/ shows a visitor the pitch, a way to play, and today's Daily Draft pool", async () => {
  const before = dailyTheme(new Date()).theme.name;
  const jp = await visitorOn(browser(), "/");
  await jp.page.getByRole("heading", { level: 1, name: /Draft your squad\.\s*Outsmart the market\./ }).waitFor();
  // The Daily Draft card's own heading (a trailer's heading can name the Daily Draft too).
  await jp.page.getByRole("heading", { name: /^Daily Draft$/i }).waitFor();
  const after = dailyTheme(new Date()).theme.name;
  const text = await textOf(jp, "main");
  assert.ok(text.includes(before) || text.includes(after), `shows today's theme (${before})`);
  assert.equal(await jp.page.getByRole("heading", { name: /Missions/i }).count(), 0);
  assertNoPageErrors(jp, "/");
  await jp.context.close();
});

test("/ shows a signed-in player their own missions", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Home GM`);
  await jp.page.getByRole("heading", { name: /Missions/i }).waitFor();
  assertNoPageErrors(jp, "/ signed in");
  await jp.context.close();
});

test("/ on a wide screen opens a card's standings together with the card beside it, and only that one", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Pairs GM`);
  const card = (name: RegExp) => jp.page.getByRole("region", { name });
  const toggle = (name: RegExp) => card(name).getByRole("button", { name: /^(Standings|Your team)/ });
  const expanded = async (name: RegExp) => (await toggle(name).getAttribute("aria-expanded")) === "true";
  const [daily, mode, weekly, franchise] = [/^Daily draft/, /^Weekly mode/, /^Weekly challenge/, /^Monthly Franchise/];

  await toggle(daily).click();
  await jp.page.waitForFunction(() => document.querySelectorAll('[aria-expanded="true"]').length >= 2);
  assert.deepEqual(
    [await expanded(daily), await expanded(mode), await expanded(weekly), await expanded(franchise)],
    [true, true, false, false],
    "the Daily Draft opens with Weekly Mode, the card beside it",
  );
  await toggle(weekly).click();
  await jp.page.waitForFunction(() => document.querySelectorAll('[aria-expanded="true"]').length >= 4);
  assert.equal(await expanded(franchise), true, "the Weekly Challenge opens with the Monthly Franchise beside it");
  assertNoPageErrors(jp, "/ standings pairs");
  await jp.context.close();
});

/** The Eastern day of a moment ("2026-12-03"). */
const easternDay = (t: Date) => t.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const HOUR = 60 * 60 * 1000;

/** Opens / with the browser's clock `ahead` ms past the server's (the cached page was built now). */
async function homeOpenedLater(ahead: number, what: string) {
  const jp = await visitorPage(browser());
  await jp.page.clock.setSystemTime(new Date(Date.now() + ahead));
  await jp.page.goto(appUrl("/"));
  await jp.page.getByRole("heading", { level: 1, name: /Draft your squad\.\s*Outsmart the market\./ }).waitFor();
  await jp.page.waitForLoadState("networkidle");
  assertNoPageErrors(jp, what);
  await jp.context.close();
}

test(
  "/ built in an earlier hour of the same day than the browser opens it takes over without an error",
  {
    skip:
      easternDay(new Date(Date.now() + HOUR)) !== easternDay(new Date()) &&
      "an hour from now is tomorrow: that's the next test",
  },
  () => homeOpenedLater(HOUR, "home page an hour after it was built"),
);

test("/ built on an earlier day than the browser opens it takes over without an error", () =>
  homeOpenedLater(24 * HOUR, "home page a day after it was built"));

test("/share shows a shared result: the score, the pool, the opponent and the lineup", async () => {
  const lineup = PLAYERS.slice(0, 5);
  const q = new URLSearchParams({ k: "result", w: "1", s: "4-1", o: "CPU", c: "modern-day" });
  q.set("p", lineup.map((p) => p.id).join(","));
  const jp = await visitorOn(browser(), `/share?${q}`);
  await jp.page.getByText("Won 4-1").waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, new RegExp(`${categoryName("modern-day")} · vs CPU`, "i"));
  for (const p of lineup) assert.ok(text.includes(p.name.split(" ").slice(-1)[0]), `lineup shows ${p.name}`);
  assert.equal(await jp.page.title(), "Won 4-1 vs CPU on Courtside GM");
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

test("/share with no result to show has the site's name as its title, once", async () => {
  const jp = await visitorOn(browser(), "/share?k=nonsense");
  await jp.page.getByRole("heading", { name: "Think you can beat that?" }).waitFor();
  // The site's own title (the home page's), with the name in it once: not "… | Courtside GM" on top.
  const title = await jp.page.title();
  assert.equal(title, PREVIEW_TITLE);
  assert.equal(title.split("Courtside GM").length - 1, 1, title);
  await jp.context.close();
});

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
