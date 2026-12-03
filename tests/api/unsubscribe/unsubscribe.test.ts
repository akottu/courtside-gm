/**
 * Action: someone confirms unsubscribing (the confirmation page's button, or
 * a mail app's one-click "Unsubscribe": a post to
 * /api/unsubscribe?uid=<id>&sig=<signature>). A link signed for that account
 * turns their emails off; any other link is refused (400) and changes
 * nothing. Runs against the local Supabase stack; the signature is the
 * server's own (`unsubscribeSignature`, keyed from the local service-role key).
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { NextRequest } from "next/server";
import { unsubscribeSignature } from "@/server/unsubscribe";
import { newSignedInPlayer, useLocalStack } from "../../helpers/localSupabase";
import { check, postReq } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let POST: (request: NextRequest) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/unsubscribe/route"));
});

const sigOf = (id: string) => unsubscribeSignature(id)!;
// A mail app's one-click unsubscribe sends this form body (RFC 8058); the route reads only the link.
const confirm = (query: string) => POST(postReq(`/api/unsubscribe${query}`, "List-Unsubscribe=One-Click"));

async function emailsOn(id: string): Promise<boolean> {
  const row = check(await admin.from("profiles").select("email_notifications").eq("id", id).single(), "profile");
  return (row as { email_notifications: boolean }).email_notifications;
}

const INVALID = "This unsubscribe link isn't valid.";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a link signed for the account turns its emails off and says so", async () => {
  const player = await newSignedInPlayer();
  const res = await confirm(`?uid=${player.id}&sig=${sigOf(player.id)}`);
  assert.equal(res.status, 200);
  assert.ok((await res.text()).includes("You've been unsubscribed."));
  assert.equal(await emailsOn(player.id), false);
});

test("confirming twice leaves emails off and still says so", async () => {
  const player = await newSignedInPlayer();
  check(await admin.from("profiles").update({ email_notifications: false }).eq("id", player.id), "profile");
  const res = await confirm(`?uid=${player.id}&sig=${sigOf(player.id)}`);
  assert.equal(res.status, 200);
  assert.equal(await emailsOn(player.id), false);
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a link signed for another account is refused (400) and neither account's emails change", async () => {
  const [player, other] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
  const res = await confirm(`?uid=${player.id}&sig=${sigOf(other.id)}`);
  assert.equal(res.status, 400);
  assert.ok((await res.text()).includes(INVALID));
  assert.deepEqual([await emailsOn(player.id), await emailsOn(other.id)], [true, true]);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a link with no account, no signature, or a mangled signature is refused (400) and emails stay on", async () => {
  const player = await newSignedInPlayer();
  const sig = sigOf(player.id);
  for (const query of [
    "",
    `?uid=${player.id}`,
    `?sig=${sig}`,
    `?uid=${player.id}&sig=`,
    `?uid=${player.id}&sig=${sig}x`,
    `?uid=${player.id}&sig=${sig.toUpperCase()}`,
  ]) {
    const res = await confirm(query);
    assert.equal(res.status, 400, query);
    assert.ok((await res.text()).includes(INVALID), query);
  }
  assert.equal(await emailsOn(player.id), true);
});
