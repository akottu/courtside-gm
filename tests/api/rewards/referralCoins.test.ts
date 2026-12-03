/**
 * Action: a player who came from a friend's invite link claims the rewards for
 * a game they just saved (POST /api/games/rewards, { gameId, flow: "cpu" }),
 * and the invite coins are paid (src/server/rewards payReferral): the new
 * player gets REFERRAL_WELCOME and the friend REFERRAL_REWARD, each once (the
 * coin_awards rows "referral_welcome" and "referral", keyed by the new
 * player), the friend for at most MAX_PAID_REFERRALS players. Who invited whom
 * is the stored referrals row (recorded by POST /api/account/referral,
 * tests/api/account/referral.test.ts), never anything in the request.
 * Runs against the local Supabase stack: real sign-in, real database, the
 * real route. The game's own coins are tested in tests/api/rewards/cpu.test.ts.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { COINS } from "@/domain/progression/coins";
import { currentDay } from "@/domain/progression/missions";
import { localProfileNamed, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { awardsOf, insertAward, playerWithProfile, profileOf, savedGame } from "../../helpers/economyApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/games/rewards/route"));
});

const claim = (body: unknown, player: TestPlayer) => POST(post("/api/games/rewards", body, player));

/** Starting state: a friend with 0 coins who shares their invite link. */
async function friend(): Promise<string> {
  const id = await localProfileNamed("Inviter");
  const { error } = await admin.from("profiles").update({ coins: 0 }).eq("id", id);
  if (error) throw new Error(error.message);
  return id;
}

/** Starting state: a new player with 0 coins, recorded as invited by `inviter` (if any). */
async function newcomer(inviter: string | null): Promise<TestPlayer> {
  const me = await playerWithProfile({ coins: 0 });
  if (inviter) {
    const { error } = await admin.from("referrals").insert({ user_id: me.id, referrer_id: inviter });
    if (error) throw new Error(error.message);
  }
  return me;
}

/** The player claims a just-saved 4-2 win; the response must be 200. Returns its breakdown. */
async function playAndClaim(me: TestPlayer, extra: Record<string, unknown> = {}) {
  const gameId = await savedGame(me.id, { won: true, seriesResult: "4-2" });
  const res = await claim({ gameId, flow: "cpu", ...extra }, me);
  assert.equal(res.status, 200);
  return ((await res.json()) as { breakdown: { label: string; amount: number }[] }).breakdown;
}

/** Ending state: the invite coins in a player's ledger. */
const inviteAwards = async (id: string) =>
  (await awardsOf(id)).filter((a) => a.source === "referral" || a.source === "referral_welcome");
const coins = async (id: string) => (await profileOf<{ coins: number }>(id, "coins")).coins;

describe("invite coins on a rewarded game", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the invited player's first rewarded game pays them the welcome coins and their friend the invite coins", async () => {
    const inviter = await friend();
    const me = await newcomer(inviter);

    const breakdown = await playAndClaim(me);

    assert.deepEqual(
      breakdown.find((b) => b.label === "Invited by a friend"),
      { label: "Invited by a friend", amount: COINS.REFERRAL_WELCOME },
    );
    assert.deepEqual(await inviteAwards(me.id), [
      { source: "referral_welcome", ref: me.id, amount: COINS.REFERRAL_WELCOME },
    ]);
    assert.deepEqual(await inviteAwards(inviter), [{ source: "referral", ref: me.id, amount: COINS.REFERRAL_REWARD }]);
    assert.equal(await coins(inviter), COINS.REFERRAL_REWARD);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a second rewarded game pays neither player the invite coins again", async () => {
    const inviter = await friend();
    const me = await newcomer(inviter);
    await playAndClaim(me); // starting state: the invite coins were paid

    const breakdown = await playAndClaim(me);

    assert.equal(
      breakdown.some((b) => b.label === "Invited by a friend"),
      false,
    );
    assert.equal((await inviteAwards(me.id)).length, 1);
    assert.deepEqual(await inviteAwards(inviter), [{ source: "referral", ref: me.id, amount: COINS.REFERRAL_REWARD }]);
    assert.equal(await coins(inviter), COINS.REFERRAL_REWARD);
  });

  test(`a friend already paid for ${COINS.MAX_PAID_REFERRALS} players gets nothing more; the new player still gets the welcome`, async () => {
    const inviter = await friend();
    for (let i = 0; i < COINS.MAX_PAID_REFERRALS; i++)
      await insertAward(inviter, {
        source: "referral",
        ref: randomUUID(),
        amount: COINS.REFERRAL_REWARD,
        day: currentDay(),
      });
    const me = await newcomer(inviter);

    await playAndClaim(me);

    assert.deepEqual(await inviteAwards(me.id), [
      { source: "referral_welcome", ref: me.id, amount: COINS.REFERRAL_WELCOME },
    ]);
    const paid = await inviteAwards(inviter);
    assert.equal(paid.length, COINS.MAX_PAID_REFERRALS);
    assert.equal(
      paid.some((a) => a.ref === me.id),
      false,
    );
    assert.equal(await coins(inviter), 0);
  });

  test("a player nobody invited gets no invite coins", async () => {
    const me = await newcomer(null);

    const breakdown = await playAndClaim(me);

    assert.equal(
      breakdown.some((b) => b.label === "Invited by a friend"),
      false,
    );
    assert.deepEqual(await inviteAwards(me.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("an inviter named in the request is ignored: nobody is paid invite coins", async () => {
    const someone = await friend();
    const me = await newcomer(null);

    await playAndClaim(me, { referrerId: someone, referrer_id: someone, code: someone });

    assert.deepEqual(await inviteAwards(me.id), []);
    assert.deepEqual(await inviteAwards(someone), []);
    assert.equal(await coins(someone), 0);
  });
});
