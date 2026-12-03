/**
 * Action: someone opens the unsubscribe link from an email
 * (GET /api/unsubscribe?uid=<id>&sig=<signature>). A valid link shows a
 * confirmation page whose button sends the same link back; opening it
 * unsubscribes nobody (link scanners and preview bots open links). A link
 * that isn't signed for that account shows "isn't valid" (400). Runs against
 * the local Supabase stack; the signature is the server's own
 * (`unsubscribeSignature`, keyed from the local service-role key).
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { NextRequest } from "next/server";
import { unsubscribeSignature } from "@/server/unsubscribe";
import { newSignedInPlayer, useLocalStack } from "../../helpers/localSupabase";
import { check, getReq } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let GET: (request: NextRequest) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/unsubscribe/route"));
});

const sigOf = (id: string) => unsubscribeSignature(id)!;
const open = (query: string) => GET(getReq(`/api/unsubscribe${query}`));

async function emailsOn(id: string): Promise<boolean> {
  const row = check(await admin.from("profiles").select("email_notifications").eq("id", id).single(), "profile");
  return (row as { email_notifications: boolean }).email_notifications;
}

const INVALID = "This unsubscribe link isn't valid.";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a valid link shows a confirmation page whose button sends the same signed link, and emails stay on", async () => {
  const player = await newSignedInPlayer();
  const sig = sigOf(player.id);
  const res = await open(`?uid=${player.id}&sig=${sig}`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /^text\/html/);
  const html = await res.text();
  assert.match(html, /Stop all emails from Courtside GM\?/);
  const action = `/api/unsubscribe?uid=${encodeURIComponent(player.id)}&sig=${encodeURIComponent(sig)}`;
  assert.ok(html.includes(`<form method="post" action="${action}">`), "the button posts the signed link back");
  assert.equal(await emailsOn(player.id), true);
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a link signed for another account is refused (400) with the 'not valid' page", async () => {
  const [player, other] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
  const res = await open(`?uid=${player.id}&sig=${sigOf(other.id)}`);
  assert.equal(res.status, 400);
  const html = await res.text();
  assert.ok(html.includes(INVALID));
  assert.ok(!html.includes("<form"), "no unsubscribe button");
  assert.equal(await emailsOn(player.id), true);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a link with no account, no signature, or a mangled signature is refused (400)", async () => {
  const player = await newSignedInPlayer();
  const sig = sigOf(player.id);
  for (const query of [
    "",
    `?uid=${player.id}`,
    `?sig=${sig}`,
    `?uid=&sig=${sig}`,
    `?uid=${player.id}&sig=${sig}x`,
    `?uid=${player.id}&sig=${sig.slice(1)}`,
  ]) {
    const res = await open(query);
    assert.equal(res.status, 400, query);
    assert.ok((await res.text()).includes(INVALID), query);
  }
});
