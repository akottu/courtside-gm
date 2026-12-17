/**
 * Action: a GM's Franchise team reaches 100 power (Triple Digits; markCentury, on POST /api/franchise view and
 * claim). The first time this month the team is marked (century_at), paid once (COINS.FRANCHISE_CENTURY_FIRST the
 * first time ever, COINS.FRANCHISE_CENTURY after), the
 * response says so (the page celebrates), and every other GM in the league gets a 'franchise' notification.
 * Runs against the local Supabase stack: real sign-in, real database, the real route.
 *
 * Invalid input: n/a, the view takes no input.
 *
 * Shared state: the clock (Date only) is frozen at AT, a month only this file uses. Each test makes its own GMs and
 * teams, and checks only their rows.
 */
import { after, before, describe, mock, test } from "node:test";
import assert from "node:assert/strict";
import { franchisePlayers } from "@/domain/modes/franchise";
import { COINS } from "@/domain/progression/coins";
import { newSignedInPlayer, post, uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { FRANCHISE_STARS, awardsOf, insertAward, insertTeam } from "../../helpers/economyApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/franchise/route"));
});

/** 1pm Eastern on 15 September 2025: month "2025-09", not another franchise test file's. */
const AT = new Date("2025-09-15T17:00:00Z");
const MONTH = "2025-09";
before(() => mock.timers.enable({ apis: ["Date"], now: AT }));
after(() => mock.timers.reset());

const view = (player: TestPlayer) => POST(post("/api/franchise", { action: "view" }, player));
const line = (playerId: number) => ({ player_id: playerId, paid: 1, at: "2025-09-01T00:00:00Z" });
/** Thirteen of the best: over 100 power with the money a GM has mid-month. */
const STACKED = FRANCHISE_STARS.slice(0, 13).map((p) => line(p.id));
/** Five good players and eight minimum contracts: well under 100. */
const ORDINARY = franchisePlayers()
  .filter((p) => p.rating < 85)
  .slice(0, 5)
  .map((p) => line(p.id));

async function centuryAt(userId: string): Promise<string | null> {
  const { data, error } = await admin
    .from("franchise_teams")
    .select("century_at")
    .eq("month", MONTH)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.century_at as string | null) ?? null;
}

/**
 * The 'franchise' notifications titled `title` that a GM has (they're sent without waiting: give them a moment).
 * Other tests' GMs share this month's league, so the title picks out the news this test is about.
 */
async function leagueNews(userId: string, title: string): Promise<{ title: string; body: string; link: string }[]> {
  for (let i = 0; i < 20; i++) {
    const { data } = await admin
      .from("in_app_notifications")
      .select("title, body, link")
      .eq("user_id", userId)
      .eq("type", "franchise")
      .eq("title", title);
    if (data && data.length > 0) return data as { title: string; body: string; link: string }[];
    await new Promise((r) => setTimeout(r, 100));
  }
  return [];
}

describe("Triple Digits", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a team at 100+ joins once: marked, paid, celebrated, and the rest of the league is told", async () => {
    const gm = await newSignedInPlayer();
    const rival = await newSignedInPlayer();
    // A name of its own: the other test's GM also hits 100 in this month's league and tells the rival too.
    const name = `GM ${uniqueTag()}`;
    const { error } = await admin.from("profiles").update({ display_name: name }).eq("id", gm.id);
    if (error) throw new Error(error.message);
    await insertTeam(MONTH, gm.id, { joined_day: 0, roster: STACKED });
    await insertTeam(MONTH, rival.id, { joined_day: 0 });

    const res = await view(gm);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.ok(json.me.score >= 100, `the stacked team is at ${json.me.score}`);
    assert.deepEqual(json.century, { coins: COINS.FRANCHISE_CENTURY_FIRST }, "the first time ever: the big prize");
    assert.ok(await centuryAt(gm.id), "the team is marked");
    assert.deepEqual(
      (await awardsOf(gm.id)).filter((a) => a.source === "franchise_century"),
      [{ source: "franchise_century", ref: MONTH, amount: COINS.FRANCHISE_CENTURY_FIRST }],
    );
    assert.ok(
      json.league.find((t: { userId: string }) => t.userId === gm.id)?.century,
      "the league shows the team in the club",
    );
    const news = await leagueNews(rival.id, `${name} hit triple digits`);
    assert.equal(news.length, 1);
    assert.equal(news[0].link, "/franchise");

    // Again: already in the club, nothing more.
    const again = await (await view(gm)).json();
    assert.equal(again.century, null);
    assert.equal((await awardsOf(gm.id)).filter((a) => a.source === "franchise_century").length, 1);
  });

  test("a GM who got there in an earlier month gets the monthly prize this time", async () => {
    const gm = await newSignedInPlayer();
    await insertAward(gm.id, {
      source: "franchise_century",
      ref: "2025-08",
      amount: COINS.FRANCHISE_CENTURY_FIRST,
      day: "2025-08",
    });
    await insertTeam(MONTH, gm.id, { joined_day: 0, roster: STACKED });
    const json = await (await view(gm)).json();
    assert.deepEqual(json.century, { coins: COINS.FRANCHISE_CENTURY });
    assert.deepEqual(
      (await awardsOf(gm.id)).filter((a) => a.source === "franchise_century").map((a) => [a.ref, a.amount]),
      [
        ["2025-08", COINS.FRANCHISE_CENTURY_FIRST],
        [MONTH, COINS.FRANCHISE_CENTURY],
      ],
    );
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a team under 100 isn't in the club: not marked, not paid, no celebration", async () => {
    const gm = await newSignedInPlayer();
    await insertTeam(MONTH, gm.id, { joined_day: 0, roster: ORDINARY });
    const json = await (await view(gm)).json();
    assert.ok(json.me.score < 100, `the team is at ${json.me.score}`);
    assert.equal(json.century, null);
    assert.equal(await centuryAt(gm.id), null);
    assert.deepEqual(
      (await awardsOf(gm.id)).filter((a) => a.source === "franchise_century"),
      [],
    );
  });
});
