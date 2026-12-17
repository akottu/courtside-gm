/**
 * Action: reading a GM's group draft finishes for achievements (src/data/achievementEvents
 * fetchGroupEvents), as the bot pass and the browser do. A finish counts whether or not the group keeps a
 * seat list: Group Gauntlet doesn't, so its size is its number of members and its seed is unknown (0).
 *
 * Runs against the local Supabase stack with the server's admin client; each test makes its own GMs and group.
 *
 * Invalid input: n/a, the GM and the time come from stored rows, not from anyone's input.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DEFAULT_POOL } from "@/domain/types";
import { fetchGroupEvents } from "@/data/achievementEvents";
import { newLocalAccount, useLocalStack } from "../../helpers/localSupabase";

const { admin } = useLocalStack();

const FINISHED = "2026-12-08T08:10:54.638Z";

/** Starting state: a finished Group Gauntlet (no seat list) with these members and places. */
async function finishedGauntlet(members: { id: string; place: number | null }[], status = "done"): Promise<string> {
  const { data, error } = await admin
    .from("group_matches")
    .insert({
      code: randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase(),
      category: DEFAULT_POOL,
      size: members.length,
      visibility: "private",
      pace: "async",
      format: "rounds",
      mode: "gauntlet",
      status,
      host_id: members[0].id,
      host_name: "Host GM",
      last_move_at: FINISHED,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const id = (data as { id: string }).id;
  for (const m of members) {
    const { error: memberError } = await admin
      .from("group_members")
      .insert({ match_id: id, user_id: m.id, name: "GM", cpu: false, place: m.place });
    if (memberError) throw new Error(memberError.message);
  }
  return id;
}

test("a finished Group Gauntlet counts: its size is its members, its place the GM's, its seed unknown", async () => {
  const [me, b, c] = await Promise.all([newLocalAccount(), newLocalAccount(), newLocalAccount()]);
  const id = await finishedGauntlet([
    { id: me, place: 2 },
    { id: b, place: 1 },
    { id: c, place: 3 },
  ]);
  const r = await fetchGroupEvents(admin, me, null);
  assert.ok(r.ok);
  assert.deepEqual(r.value, [{ kind: "group", at: FINISHED, id, size: 3, place: 2, seed: 0 }]);
});

test("a group still being played, or one the GM has no place in, doesn't count; nor one finished before `after`", async () => {
  const [me, b] = await Promise.all([newLocalAccount(), newLocalAccount()]);
  await finishedGauntlet(
    [
      { id: me, place: 1 },
      { id: b, place: 2 },
    ],
    "active",
  );
  await finishedGauntlet([
    { id: b, place: 1 },
    { id: me, place: null },
  ]);
  const done = await finishedGauntlet([
    { id: me, place: 1 },
    { id: b, place: 2 },
  ]);
  const all = await fetchGroupEvents(admin, me, null);
  const later = await fetchGroupEvents(admin, me, FINISHED);
  assert.ok(all.ok && later.ok);
  assert.deepEqual(
    all.value.map((e) => e.kind === "group" && e.id),
    [done],
  );
  assert.deepEqual(later.value, [], "finished at `after` exactly: already replayed");
});
