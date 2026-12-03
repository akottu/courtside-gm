/**
 * Journey: the player-pool pages. /pools lists every pool; /pools/<id> shows
 * one pool's players by rating, with a way into a draft that depends on
 * whether the pool is free; an unknown pool is the not-found page.
 *
 * /pools has no sad or invalid path: it's public, the same for everyone, and
 * reads no input.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { poolPage, poolPages } from "@/domain/players/poolPages";
import { appUrl, assertNoPageErrors, useBrowser, visitorPage } from "../../../helpers/journey";
import { textOf, visitorOn, waitForNotFound } from "../../../helpers/journeyPages";

const browser = useBrowser();

test("/pools lists every pool, each linking to its own page", async () => {
  const jp = await visitorOn(browser(), "/pools");
  await jp.page.getByRole("heading", { level: 1, name: "NBA player pools" }).waitFor();
  const pools = poolPages();
  assert.match(await textOf(jp, "main"), new RegExp(`${pools.length} pools`));
  const links = await jp.page
    .locator('main a[href^="/pools/"]')
    .evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  assert.deepEqual(new Set(links), new Set(pools.map((p) => `/pools/${p.id}`)));
  assertNoPageErrors(jp, "/pools");
  await jp.context.close();
});

test("/pools/<free pool> shows that pool's top players by rating and a link to draft it", async () => {
  const pool = poolPage("modern-day")!;
  const jp = await visitorOn(browser(), "/pools/modern-day");
  await jp.page.getByRole("heading", { level: 1, name: `${pool.name} NBA Draft` }).waitFor();
  const rows = await jp.page.locator("tbody tr td:first-child").allInnerTexts();
  assert.deepEqual(
    rows.slice(0, 5),
    pool.players.slice(0, 5).map((p) => p.name),
  );
  assert.ok(rows.length > 5);
  assert.equal(
    await jp.page.getByRole("link", { name: `Draft ${pool.name}` }).getAttribute("href"),
    "/draft?category=modern-day",
  );
  assertNoPageErrors(jp, "/pools/modern-day");
  await jp.context.close();
});

test("/pools/<locked pool> says how it unlocks and offers Modern Day instead of a draft of it", async () => {
  const locked = poolPages().find((p) => !p.unlock.free)!;
  assert.ok(locked && !locked.unlock.free, "a locked pool exists");
  const jp = await visitorOn(browser(), `/pools/${locked.id}`);
  await jp.page.getByRole("heading", { level: 1, name: `${locked.name} NBA Draft` }).waitFor();
  assert.match(await textOf(jp, "main"), /Unlocks as you play:/);
  assert.equal(
    await jp.page.getByRole("link", { name: "Start with Modern Day" }).getAttribute("href"),
    "/draft?category=modern-day",
  );
  assert.equal(await jp.page.getByRole("link", { name: `Draft ${locked.name}` }).count(), 0);
  assertNoPageErrors(jp, "/pools/<locked>");
  await jp.context.close();
});

test("/pools/<unknown or malformed id> is the not-found page (404)", async () => {
  for (const id of ["no-such-pool", "%3Cscript%3E", "modern-day%2F..%2Fx"]) {
    const jp = await visitorPage(browser());
    const res = await jp.page.goto(appUrl(`/pools/${id}`));
    assert.equal(res?.status(), 404, id);
    await waitForNotFound(jp);
    assertNoPageErrors(jp, `/pools/${id}`);
    await jp.context.close();
  }
});
