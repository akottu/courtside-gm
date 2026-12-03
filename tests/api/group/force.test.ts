/**
 * Action: a GM in a sealed group plays the draft out without the missing
 * lists once the list clock has run out (POST /api/group, { op: "force", id }).
 * Missing lists pass on everyone. Runs against the local Supabase stack: real
 * sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { allPassList, playBracket, resolveGroupDraft, type GroupLine, type GroupState } from "@/domain/pvp/groupDraft";
import { FORFEIT_AFTER_MS } from "@/domain/pvp/pvp";
import { withSeed } from "@/domain/rng";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupWith, playerSeat } from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const force = (id: unknown, player: TestPlayer | null) => POST(post("/api/group", { op: "force", id }, player));

const HOUR = 3600_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

/** A list in pool order: `amount` on the first player, a pass on everyone else. */
const listFor = (state: GroupState, amount: number): GroupLine[] =>
  state.pool.map((p, i) =>
    i === 0 ? { player_id: p.id, passed: false, amount } : { player_id: p.id, passed: true, amount: 0 },
  );

/**
 * Starting state: a sealed draft between the host (seat 0) and another GM
 * (seat 1), the host's list in, the other's missing, its list clock set to
 * `deadline` (null: a group from before lists had a clock).
 */
async function sealedGroup(
  deadline: string | null,
  opts: { pace?: "live"; hostPlays?: boolean; hostSubmitted?: boolean } = {},
) {
  const a = await playerSeat("First");
  const b = await playerSeat("Second");
  const hostPlays = opts.hostPlays ?? true;
  const group = await groupWith({
    others: hostPlays ? [b] : [a, b],
    hostPlays,
    status: "active",
    format: "sealed",
  });
  const first = group.seats[0].id;
  // A live-pace sealed group is the old live sealed kind (lists in minutes).
  await admin
    .from("group_matches")
    .update({ list_deadline: deadline, pace: opts.pace ?? "async" })
    .eq("id", group.id);
  const list = listFor(group.state!, 7);
  if (opts.hostSubmitted !== false) {
    await admin.from("group_lists").insert({ match_id: group.id, user_id: first, list });
    await admin.from("group_members").update({ submitted: true }).eq("match_id", group.id).eq("user_id", first);
  }
  return { ...group, state: group.state!, list, second: b, first: hostPlays ? null : a };
}

/** The draft and bracket the server plays from these lists and the group's seed. */
const playedOut = (seed: string, state: GroupState, lists: GroupLine[][]) =>
  withSeed(seed, () => {
    const final = resolveGroupDraft(state, lists);
    return { final, results: playBracket(final) };
  });

async function expectUnplayed(id: string, state: GroupState) {
  const row = await groupRow(id);
  assert.deepEqual([row.status, row.version, row.state, row.results], ["active", 0, state, null]);
}

describe("force", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("after the list clock runs out, a GM who sent their list plays the draft out: the missing list passes on everyone", async () => {
    const group = await sealedGroup(ago(HOUR));
    const res = await force(group.id, group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const expected = playedOut(group.seed, group.state, [group.list, allPassList(group.state)]);
    const row = await groupRow(group.id);
    assert.equal(row.status, "done");
    assert.deepEqual(row.state, expected.final);
    assert.deepEqual(row.results, expected.results);
  });

  test("in a live sealed group, a GM who hasn't sent a list may play it out once the clock runs out", async () => {
    const group = await sealedGroup(ago(60_000), { pace: "live" });
    assert.equal((await force(group.id, group.second.player)).status, 200);
    assert.equal((await groupRow(group.id)).status, "done");
  });

  test("a host without a seat plays the draft out once the clock runs out", async () => {
    const group = await sealedGroup(ago(HOUR), { hostPlays: false });
    assert.equal((await force(group.id, group.host)).status, 200);
    const row = await groupRow(group.id);
    assert.equal(row.status, "done");
    assert.deepEqual(row.state, playedOut(group.seed, group.state, [group.list, allPassList(group.state)]).final);
  });

  test("a group from before list clocks can be played out 72 hours after the last list came in", async () => {
    const group = await sealedGroup(null);
    await admin
      .from("group_matches")
      .update({ last_move_at: ago(FORFEIT_AFTER_MS + 60_000) })
      .eq("id", group.id);
    assert.equal((await force(group.id, group.host)).status, 200);
    assert.equal((await groupRow(group.id)).status, "done");
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("before the list clock runs out, nobody can play it out (400) and the draft waits", async () => {
    const group = await sealedGroup(new Date(Date.now() + HOUR).toISOString());
    assert.deepEqual(await errorOf(await force(group.id, group.host)), {
      status: 400,
      error: "The clock hasn't run out yet.",
    });
    await expectUnplayed(group.id, group.state);
  });

  test("in an async group, a GM who hasn't sent their list can't play it out (403) even after the clock", async () => {
    const group = await sealedGroup(ago(HOUR));
    assert.deepEqual(await errorOf(await force(group.id, group.second.player)), {
      status: 403,
      error: "Submit your own list first.",
    });
    await expectUnplayed(group.id, group.state);
  });

  test("a seatless host can't play it out before the clock runs out (400)", async () => {
    const group = await sealedGroup(new Date(Date.now() + HOUR).toISOString(), { hostPlays: false });
    assert.equal((await errorOf(await force(group.id, group.host))).status, 400);
    await expectUnplayed(group.id, group.state);
  });

  test("a group from before list clocks can't be played out within 72 hours of the last list (400)", async () => {
    const group = await sealedGroup(null);
    await admin
      .from("group_matches")
      .update({ last_move_at: ago(FORFEIT_AFTER_MS - HOUR) })
      .eq("id", group.id);
    assert.equal((await errorOf(await force(group.id, group.host))).status, 400);
    assert.equal((await groupRow(group.id)).status, "active");
  });

  test("a player who isn't in the group can't play it out (403)", async () => {
    const group = await sealedGroup(ago(HOUR));
    assert.deepEqual(await errorOf(await force(group.id, await newSignedInPlayer())), {
      status: 403,
      error: "You're not in this match.",
    });
    await expectUnplayed(group.id, group.state);
  });

  test("a group that isn't in progress can't be played out (400)", async () => {
    const group = await sealedGroup(ago(HOUR));
    await admin.from("group_matches").update({ status: "cancelled" }).eq("id", group.id);
    assert.deepEqual(await errorOf(await force(group.id, group.host)), {
      status: 400,
      error: "This match isn't in progress.",
    });
    assert.equal((await groupRow(group.id)).results, null);
  });

  test("a round-by-round draft can't be forced (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active", format: "rounds" });
    await admin
      .from("group_matches")
      .update({ list_deadline: ago(HOUR) })
      .eq("id", group.id);
    assert.deepEqual(await errorOf(await force(group.id, group.host)), {
      status: 400,
      error: "This draft is played round by round.",
    });
    assert.equal((await groupRow(group.id)).status, "active");
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a group id that isn't text up to 64 characters is refused (400), and an unknown group is not found (404)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(await errorOf(await force(id, player)), { status: 400, error: "Bad match id." }, String(id));
    }
    assert.equal((await errorOf(await force(randomUUID(), player))).status, 404);
  });
});
