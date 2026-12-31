/**
 * Action: a signed-in player starts today's Weekly Mode draft
 * (POST /api/mode-week, { week }). Each start opens a try and hands back its
 * token, until the day's MODE_WEEK_TRIES_PER_DAY run out; then it's practice
 * (src/server/modeWeek.ts).
 * Runs against the local Supabase stack: real sign-in, real database, the
 * real route. The week is the real current one; each test makes its own player.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  MODE_WEEK_TRIES_PER_DAY,
  currentModeWeek,
  easternDay,
  previousModeWeek,
} from "@/domain/progression/modeOfTheWeek";
import { newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/mode-week/route"));
});

const start = (body: unknown, player: TestPlayer | null) => POST(post("/api/mode-week", body, player));
const thisWeek = () => currentModeWeek(new Date()).id;

/** Ending state: the player's tries. */
async function triesOf(id: string) {
  const { data, error } = await admin.from("mode_week_entries").select("week, day, token, game_id").eq("user_id", id);
  if (error) throw new Error(error.message);
  return data;
}

describe("mode-week start", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a start opens a try for the caller and returns its token", async () => {
    const me = await newSignedInPlayer();
    const res = await start({ week: thisWeek() }, me);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ranked: boolean; token: string };
    assert.equal(body.ranked, true);
    assert.deepEqual(await triesOf(me.id), [
      { week: thisWeek(), day: easternDay(new Date()), token: body.token, game_id: null },
    ]);
  });

  test("a second start the same day opens another try with its own token", async () => {
    const me = await newSignedInPlayer();
    const first = (await (await start({ week: thisWeek() }, me)).json()) as { token: string };
    const second = (await (await start({ week: thisWeek() }, me)).json()) as { ranked: boolean; token: string };
    assert.equal(second.ranked, true);
    assert.notEqual(second.token, first.token);
    assert.deepEqual((await triesOf(me.id)).map((t) => t.token).sort(), [first.token, second.token].sort());
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("once the day's tries are used up, a start is practice and opens nothing", async () => {
    const me = await newSignedInPlayer();
    const day = easternDay(new Date());
    const rows = Array.from({ length: MODE_WEEK_TRIES_PER_DAY }, () => ({ week: thisWeek(), day, user_id: me.id }));
    const { error } = await admin.from("mode_week_entries").insert(rows);
    if (error) throw new Error(error.message);
    const res = await start({ week: thisWeek() }, me);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ranked: false, played: false });
    assert.equal((await triesOf(me.id)).length, MODE_WEEK_TRIES_PER_DAY);
  });

  test("last week can't be started", async () => {
    const me = await newSignedInPlayer();
    const res = await start({ week: previousModeWeek(new Date()).id }, me);
    assert.equal(res.status, 409);
    assert.deepEqual(await triesOf(me.id), []);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("signed out is refused", async () => {
    const res = await start({ week: thisWeek() }, null);
    assert.equal(res.status, 401);
  });

  test("a body without a week string is refused", async () => {
    const me = await newSignedInPlayer();
    for (const body of [{}, { week: 7 }, { week: "x".repeat(40) }]) {
      assert.equal((await start(body, me)).status, 400, JSON.stringify(body));
    }
  });
});
