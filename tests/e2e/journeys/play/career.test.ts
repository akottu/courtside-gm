/**
 * Journey: Story Mode (/career, src/app/career/page.tsx). A team is drafted
 * once, then plays up to five series: two regular-season, three playoff
 * rounds; a playoff loss ends the season. Only the finished season is saved,
 * and only for a signed-in player.
 *
 * The page loading with the pool asked for, and an unknown ?category= falling
 * back to a real pool: tests/e2e/journeys/pages/modes.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appUrl,
  assertNoPageErrors,
  useBrowser,
  visitorPage,
  waitSkippingPauses,
  type JourneyPage,
} from "../../../helpers/journey";

const browser = useBrowser();
/** Longest a draft plus a season may take. */
const SEASON_TIMEOUT_MS = 180_000;
/** The headline once the season is over (src/app/career/page.tsx resultText). */
const SEASON_OVER = /(CHAMPIONS! \d+-\d+ SEASON|ELIMINATED IN THE .+|SEASON OVER · \d+-\d+)$/;

/** Every request that would save a game or pay for one: inserts into games, the rewards route. */
function watchSaves(jp: JourneyPage): string[] {
  const saves: string[] = [];
  jp.page.on("request", (r) => {
    const url = r.url();
    if ((r.method() === "POST" && /\/rest\/v1\/games(\?|$)/.test(url)) || url.includes("/api/games/rewards")) {
      saves.push(`${r.method()} ${url}`);
    }
  });
  return saves;
}

/**
 * Drafts the team (a third of what may be spent on each bid, "Place here"
 * when asked) and plays series after series until the season is over.
 * Returns the final headline and how many series were played.
 */
async function playSeason(jp: JourneyPage): Promise<{ headline: string; series: number }> {
  const { page } = jp;
  const over = page.getByRole("heading", { level: 1, name: SEASON_OVER });
  const bid = page.getByRole("button", { name: /^Bid \$\d+$/ });
  const place = page.getByRole("button", { name: /^Place here/ }).first();
  const play = page.getByRole("button", { name: "Play Series" });
  const next = page.getByRole("button", { name: /^Next: / });
  const anything = over.or(bid).or(place).or(play).or(next);
  let series = 0;
  const deadline = Date.now() + SEASON_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (!(await waitSkippingPauses(page, anything, 30_000))) throw new Error("Story Mode: nothing to do for 30s.");
    assertNoPageErrors(jp, "Story Mode");
    if (await over.isVisible().catch(() => false)) {
      return { headline: (await over.innerText()).trim(), series };
    }
    if (await next.isVisible().catch(() => false)) {
      await next.click();
    } else if (await play.isVisible().catch(() => false)) {
      await play.click();
      series++;
      await play.waitFor({ state: "hidden" });
    } else if (await place.isVisible().catch(() => false)) {
      await place.click();
      await place.waitFor({ state: "hidden", timeout: 10_000 });
    } else if (await bid.isVisible().catch(() => false)) {
      const pad = (await page.getByText(/^Budget \$\d+ · Max/).textContent()) ?? "";
      const max = Number(pad.match(/\$(\d+)/)?.[1] ?? 0);
      const amount = max <= 0 ? 0 : Math.max(1, Math.round(max / 3));
      for (const d of String(amount)) await page.getByRole("button", { name: d, exact: true }).click();
      await bid.click();
      await bid.waitFor({ state: "hidden", timeout: 10_000 });
    }
  }
  throw new Error(`Story Mode: the season wasn't over within ${SEASON_TIMEOUT_MS / 1000}s (${series} series).`);
}

test("a visitor who finishes a Story Mode season is asked to sign in to save it, and nothing is saved", async () => {
  const jp = await visitorPage(browser());
  const saves = watchSaves(jp);
  await jp.page.goto(appUrl("/career?category=modern-day"));

  const { series } = await playSeason(jp);

  // Two regular-season series always; the season ends at the first playoff loss or after the Finals.
  assert.ok(series >= 3 && series <= 5, `${series} series played`);
  assert.equal(await jp.page.getByRole("button", { name: /^Next: / }).count(), 0, "no series after the season");
  await jp.page.getByText("Sign in to save your games", { exact: true }).waitFor();
  // Give a save that was going to happen time to go out (a signed-in save starts as soon as the result shows).
  await jp.page.waitForTimeout(3_000);
  assert.deepEqual(saves, [], "a visitor's season was sent to be saved");
  assertNoPageErrors(jp, "Story Mode visitor");
  await jp.context.close();
});
