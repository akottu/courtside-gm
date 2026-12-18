// The signed-in player's profile row is fetched once for everything that asks at the same moment
// (src/data/myProfile fetchMyProfile): copies of the coins and streak hooks share one request, a result
// under 10 seconds old is reused, `fresh` asks again, and a failed fetch isn't reused.
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchMyProfile, forgetMyProfile } from "@/data/myProfile";

/** A client whose get_my_profile answers `rows` in turn, counting the calls. */
function fakeClient(rows: { data: unknown; error: { message: string } | null }[]) {
  let calls = 0;
  const client = {
    rpc: (name: string) => {
      assert.equal(name, "get_my_profile");
      const row = rows[Math.min(calls, rows.length - 1)];
      calls++;
      return { maybeSingle: async () => row };
    },
  } as unknown as SupabaseClient;
  return { client, calls: () => calls };
}

afterEach(() => forgetMyProfile());

test("several parts of a page asking at once share one request and get the same row", async () => {
  const { client, calls } = fakeClient([{ data: { coins: 500 }, error: null }]);
  const results = await Promise.all([1, 2, 3, 4].map(() => fetchMyProfile(client, "u1")));
  assert.equal(calls(), 1);
  for (const r of results) assert.deepEqual(r, { data: { coins: 500 }, error: null });
});

test("`fresh` (after a purchase or a game) asks again; another player never gets the first one's row", async () => {
  const { client, calls } = fakeClient([
    { data: { coins: 500 }, error: null },
    { data: { coins: 300 }, error: null },
    { data: { coins: 9 }, error: null },
  ]);
  await fetchMyProfile(client, "u1");
  assert.deepEqual((await fetchMyProfile(client, "u1", { fresh: true })).data, { coins: 300 });
  assert.deepEqual((await fetchMyProfile(client, "u2")).data, { coins: 9 });
  assert.equal(calls(), 3);
});

test("a failed fetch isn't reused: the next caller asks again", async () => {
  const { client, calls } = fakeClient([
    { data: null, error: { message: "Load failed" } },
    { data: { coins: 1 }, error: null },
  ]);
  assert.deepEqual(await fetchMyProfile(client, "u1"), { data: null, error: { message: "Load failed" } });
  assert.deepEqual((await fetchMyProfile(client, "u1")).data, { coins: 1 });
  assert.equal(calls(), 2);
});
