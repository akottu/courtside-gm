/**
 * Action: a player signs in with the real sign-in service and calls a route.
 * Most API tests make players with `newSignedInPlayer`, which signs their token
 * with the local stack's key instead of signing in (hashing a password for
 * every test player overloaded the local sign-in service). This file shows a
 * route treats the two the same, and that the route really asks the sign-in
 * service: a deleted account's otherwise valid token is refused.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { errorOf, localTokenFor, newSignedInPlayer, post, useLocalStack } from "../../helpers/localSupabase";

const { admin, apiUrl, anonKey } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/notifications/route"));
});

/** The player's unread count, as the route reports it to that player. */
async function unreadFor(player: { id: string; token: string }) {
  const res = await POST(post("/api/notifications", { op: "list" }, player));
  assert.equal(res.status, 200);
  return ((await res.json()) as { unread: number }).unread;
}

test("a token from a real password sign-in and a locally signed one are the same player to a route", async () => {
  const email = `${randomUUID()}@example.test`;
  const password = randomUUID();
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(created.error, null);
  const id = created.data.user!.id;
  await admin.from("in_app_notifications").insert({ user_id: id, type: "challenge", title: "Hi", body: "", link: "/" });

  const browser = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const signedIn = await browser.auth.signInWithPassword({ email, password });
  assert.equal(signedIn.error, null);

  assert.equal(await unreadFor({ id, token: signedIn.data.session!.access_token }), 1);
  assert.equal(await unreadFor(localTokenFor(id)), 1);
});

test("a locally signed token for an account that was deleted is refused (401): the route asks the sign-in service", async () => {
  const player = await newSignedInPlayer();
  assert.equal((await admin.auth.admin.deleteUser(player.id)).error, null);
  assert.equal((await errorOf(await POST(post("/api/notifications", { op: "list" }, player)))).status, 401);
});
