/**
 * Journey: a live (shot-clock) match between two players on /match/<id>.
 *
 * No screen creates live matches any more (Custom Game and Online always make
 * async ones, src/components/play/CustomGameSetup.tsx), but live matches
 * still play, so the starting state is a waiting live match stored directly
 * (as the create op stores one). From there everything is the real screen:
 * the friend joins, both tap "I'm ready", and they bid against the shot clock.
 * Invalid input: n/a, the moves are the round-by-round ones
 * (tests/e2e/journeys/headToHead/friendChallenge.test.ts).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { DraftState } from "@/domain/draft/draft";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import { waitingMatch } from "../../../helpers/matchApi";
import { matchWhen, newGm, playMatchSide, type Gm } from "../../../helpers/playMatch";

const browser = useBrowser();
/** The shortest shot clock a live match can have (SHOT_CLOCK_OPTIONS). */
const SHOT_CLOCK = 12;

/** Starting state: a live match the host is waiting in, the friend joined, both on the ready screen. */
async function joinedLiveMatch(): Promise<{ host: Gm; friend: Gm; id: string }> {
  const host = await newGm(browser());
  const friend = await newGm(browser());
  const { id } = await waitingMatch(host.id, { format: "live", host_name: host.name, shot_clock: SHOT_CLOCK });
  await host.jp.page.goto(appUrl(`/match/${id}`));
  await host.jp.page.getByRole("heading", { level: 1, name: "Waiting for an opponent" }).waitFor();
  await friend.jp.page.goto(appUrl(`/match/${id}`));
  await friend.jp.page.getByRole("button", { name: "Join the live draft" }).click();
  for (const p of [host, friend]) await p.jp.page.getByRole("button", { name: "I’m ready" }).waitFor();
  return { host, friend, id };
}

async function stateOf(id: string): Promise<DraftState> {
  const { data, error } = await useLocalStack().admin.from("matches").select("state").eq("id", id).single();
  if (error) throw new Error(`matches: ${error.message}`);
  return (data as { state: DraftState }).state;
}

test("two players ready up and play a live match against the shot clock to the end: same result on both screens", async () => {
  const { host, friend, id } = await joinedLiveMatch();

  // Action: both tap ready, then play the draft out, each on their own screen.
  await host.jp.page.getByRole("button", { name: "I’m ready" }).click();
  await friend.jp.page.getByRole("button", { name: "I’m ready" }).click();
  const [h, f] = await Promise.all([playMatchSide(host, "bid", "host"), playMatchSide(friend, "pass", "friend")]);

  // Ending state: one won, one lost, same score, stored as done with that winner.
  assert.notEqual(h.won, f.won, `host saw "${h.headline}", friend saw "${f.headline}"`);
  assert.equal(h.score, f.score);
  const m = await matchWhen(id, (r) => r.status === "done" && r.host_rating_after !== null, "finished and rated");
  assert.equal(m.format, "live");
  assert.equal(m.winner_id, h.won ? host.id : friend.id);
  assertNoPageErrors(host.jp, "live host");
  assertNoPageErrors(friend.jp, "live friend");
  await host.jp.context.close();
  await friend.jp.context.close();
});

test("in a live match, a player who lets the shot clock run out passes: the one who bid wins the player", async () => {
  const { host, friend, id } = await joinedLiveMatch();
  await host.jp.page.getByRole("button", { name: "I’m ready" }).click();
  await friend.jp.page.getByRole("button", { name: "I’m ready" }).click();
  await friend.jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).waitFor();
  const up = (await stateOf(id)).currentPlayer!.name;

  // Action: the host bids $1; the friend does nothing until the clock runs out.
  await host.jp.page.getByRole("button", { name: "1", exact: true }).click();
  await host.jp.page.getByRole("button", { name: "Bid $1" }).click();

  // Ending state: the round resolved without the friend, the host won the player for $1, the friend's miss counted.
  const last = host.jp.page.getByText(/^Last round:/);
  await last.waitFor({ timeout: (SHOT_CLOCK + 20) * 1000 });
  const text = (await last.innerText()).replace(/\s+/g, " ");
  assert.match(text, new RegExp(`^Last round: ${up} — you \\$1, ${friend.name} passed .*you won`));
  const s = await stateOf(id);
  assert.equal(s.history[0].player.name, up);
  assert.equal(s.history[0].winner, "user");
  assert.equal(s.history[0].cpuPassed, true);
  const m = await matchWhen(id, () => true, "read");
  assert.equal(m.status, "active");
  const { data } = await useLocalStack().admin.from("matches").select("guest_misses").eq("id", id).single();
  assert.equal((data as { guest_misses: number }).guest_misses, 1);
  assertNoPageErrors(host.jp, "live timeout");
  await host.jp.context.close();
  await friend.jp.context.close();
});
