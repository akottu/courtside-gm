/**
 * Action: a signed-in player who arrived from an invite link records who
 * invited them (POST /api/account/referral, { code }: the inviter's username
 * or profile id). Only an account under REFERRAL_WINDOW_DAYS old, only once,
 * never your own link or an AI GM's (src/server/referrals.ts). The coins are
 * paid later, when the new player finishes a game (src/server/rewards.ts,
 * tested in tests/api/rewards/referralCoins.test.ts).
 * Runs against the local Supabase stack: real sign-in, real database, the real
 * route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { COINS } from "@/domain/progression/coins";
import { BOTS } from "@/domain/pvp/bots";
import {
  errorOf,
  localProfileNamed,
  newSignedInPlayer,
  post,
  uniqueTag,
  useLocalStack,
  type TestPlayer,
} from "../../helpers/localSupabase";
import { ensureBotAccounts } from "../../helpers/matchApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/account/referral/route"));
});

const claim = (body: unknown, player: TestPlayer | null) => POST(post("/api/account/referral", body, player));

/** Starting state: someone with a username, who shares their invite link. */
async function inviter(): Promise<{ id: string; username: string }> {
  const username = uniqueTag();
  return { id: await localProfileNamed("Inviter", username), username };
}

/** Starting state: a signed-in player whose account was made `days` ago. */
async function newcomer(days = 1): Promise<TestPlayer> {
  const player = await newSignedInPlayer();
  const created_at = new Date(Date.now() - days * 86_400_000).toISOString();
  const { error } = await admin.from("profiles").update({ created_at }).eq("id", player.id);
  if (error) throw new Error(error.message);
  return player;
}

/** Ending state: who the player's referral row names, or null for none. */
async function referrerOf(id: string): Promise<string | null> {
  const { data, error } = await admin.from("referrals").select("referrer_id").eq("user_id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.referrer_id as string | undefined) ?? null;
}

describe("account referral", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a new account records who invited it, by the inviter's username", async () => {
    const [bob, me] = [await inviter(), await newcomer()];
    const res = await claim({ code: bob.username }, me);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "recorded" });
    assert.equal(await referrerOf(me.id), bob.id);
  });

  test("an invite link may carry the inviter's profile id instead of a username", async () => {
    const [bob, me] = [await inviter(), await newcomer()];
    assert.deepEqual(await (await claim({ code: bob.id }, me)).json(), { status: "recorded" });
    assert.equal(await referrerOf(me.id), bob.id);
  });

  test("spaces around the code are ignored", async () => {
    const [bob, me] = [await inviter(), await newcomer()];
    assert.equal((await claim({ code: `  ${bob.username} ` }, me)).status, 200);
    assert.equal(await referrerOf(me.id), bob.id);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a second invite link doesn't replace the first: it answers 'already' and the first inviter stays", async () => {
    const [bob, carol, me] = [await inviter(), await inviter(), await newcomer()];
    await claim({ code: bob.username }, me);
    const res = await claim({ code: carol.username }, me);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "already" });
    assert.equal(await referrerOf(me.id), bob.id);
  });

  test(`an account older than ${COINS.REFERRAL_WINDOW_DAYS} days is refused (409) and nothing is recorded`, async () => {
    const [bob, me] = [await inviter(), await newcomer(COINS.REFERRAL_WINDOW_DAYS + 1)];
    assert.equal((await errorOf(await claim({ code: bob.username }, me))).status, 409);
    assert.equal(await referrerOf(me.id), null);
  });

  test(`an account just under ${COINS.REFERRAL_WINDOW_DAYS} days old still counts`, async () => {
    const [bob, me] = [await inviter(), await newcomer(COINS.REFERRAL_WINDOW_DAYS - 0.01)];
    assert.equal((await claim({ code: bob.username }, me)).status, 200);
    assert.equal(await referrerOf(me.id), bob.id);
  });

  test("your own invite link is refused (400), by username or id, and nothing is recorded", async () => {
    const me = await newcomer();
    const username = uniqueTag();
    const { error } = await admin.from("profiles").update({ username }).eq("id", me.id);
    if (error) throw new Error(error.message);
    for (const code of [username, me.id])
      assert.deepEqual(await errorOf(await claim({ code }, me)), {
        status: 400,
        error: "That's your own invite link.",
      });
    assert.equal(await referrerOf(me.id), null);
  });

  test("a username or id nobody has is not found (404) and nothing is recorded", async () => {
    const me = await newcomer();
    for (const code of [uniqueTag(), randomUUID()])
      assert.equal((await errorOf(await claim({ code }, me))).status, 404, code);
    assert.equal(await referrerOf(me.id), null);
  });

  test("an AI GM's invite link is refused (400) and nothing is recorded", async () => {
    await ensureBotAccounts(); // the AI GMs' accounts, as production has them
    const me = await newcomer();
    assert.deepEqual(await errorOf(await claim({ code: BOTS[0].id }, me)), {
      status: 400,
      error: "That invite link isn't valid.",
    });
    assert.equal(await referrerOf(me.id), null);
  });

  test("a signed-out visitor can't record one (401)", async () => {
    const bob = await inviter();
    assert.equal((await errorOf(await claim({ code: bob.username }, null))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, blank, non-text or over-64-character code, or a body that isn't JSON, is a 400 and records nothing", async () => {
    const me = await newcomer();
    for (const body of [
      {},
      { code: "" },
      { code: "   " },
      { code: 7 },
      { code: ["bob"] },
      { code: "x".repeat(65) },
      "not json",
    ])
      assert.equal((await errorOf(await claim(body, me))).status, 400, JSON.stringify(body));
    assert.equal(await referrerOf(me.id), null);
  });
});
