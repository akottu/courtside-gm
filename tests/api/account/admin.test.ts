/**
 * Action: the browser asks whether the signed-in player is an admin
 * (GET /api/account/admin), to keep the admin's own visits out of analytics.
 * The answer comes from the `admins` table, never from an email in the code.
 * Runs against the local Supabase stack: real sign-in, real database, the real
 * route.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, useLocalStack } from "../../helpers/localSupabase";
import { getAs, newAdmin, removeAdmins } from "../../helpers/adminCronApi";

useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/account/admin/route"));
});
after(removeAdmins);

test("an account in the admins table is told it's an admin", async () => {
  const admin = await newAdmin();
  const res = await GET(getAs("/api/account/admin", admin));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { admin: true });
});

test("any other signed-in player is told they aren't", async () => {
  const player = await newSignedInPlayer();
  const res = await GET(getAs("/api/account/admin", player));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { admin: false });
});

test("signed out, the route refuses (401) rather than answering", async () => {
  const res = await GET(getAs("/api/account/admin", null));
  assert.equal((await errorOf(res)).status, 401);
});
