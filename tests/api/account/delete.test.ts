/**
 * Action: a signed-in player deletes their account (POST /api/account/delete).
 * The account and everything that cascades from it go; the places that keep
 * a name or id without a cascade are cleared first: group seats and challenge
 * tries show "Deleted GM", poll votes are removed. Runs against the
 * local Supabase stack. Only accounts the test made are ever deleted.
 *
 * Invalid input: n/a, the route reads no body; the caller (their token) is the only input.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { BOT_IDS } from "@/domain/pvp/bots";
import {
  errorOf,
  newSignedInPlayer,
  post,
  uniqueTag,
  useLocalStack,
  type TestPlayer,
} from "../../helpers/localSupabase";
import { check, localTokenFor } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/account/delete/route"));
});

const deleteAccount = (player?: TestPlayer | null) => POST(post("/api/account/delete", {}, player));

async function accountExists(id: string): Promise<boolean> {
  const { data } = await admin.auth.admin.getUserById(id);
  return !!data.user;
}
async function profileExists(id: string): Promise<boolean> {
  return (check(await admin.from("profiles").select("id").eq("id", id), "profile") as unknown[]).length > 0;
}

/** Starting state: a group of `host`'s with seats for the host and `member`. Returns its id. */
async function groupWithSeats(host: TestPlayer, member: TestPlayer): Promise<string> {
  const group = check(
    await admin
      .from("group_matches")
      .insert({ code: uniqueTag(), category: "modern-day", size: 2, host_id: host.id, host_name: "Host" })
      .select("id")
      .single(),
    "group",
  ) as { id: string };
  check(
    await admin.from("group_members").insert([
      { match_id: group.id, user_id: host.id, name: "Host" },
      { match_id: group.id, user_id: member.id, name: "Leaving GM" },
    ]),
    "seats",
  );
  return group.id;
}

/** Starting state: a challenge `creator` made; `taker` (if given) has taken it. Returns its id. */
async function challenge(creator: TestPlayer, taker?: TestPlayer): Promise<string> {
  const row = check(
    await admin
      .from("challenges")
      .insert({
        creator_id: creator.id,
        creator_name: "Creator",
        category: "modern-day",
        pool: [],
        creator_roster: [],
        creator_series: {},
        creator_team_rating: 80,
      })
      .select("id")
      .single(),
    "challenge",
  ) as { id: string };
  if (taker)
    check(
      await admin.from("challenge_attempts").insert({
        challenge_id: row.id,
        user_id: taker.id,
        name: "Leaving GM",
        avatar: "https://example.test/a.png",
        roster: [],
        series: {},
        team_rating: 70,
      }),
      "attempt",
    );
  return row.id;
}

// ── Happy path ────────────────────────────────────────────────────────────────

test("deleting an account removes it and its profile; its seats and challenge tries show 'Deleted GM'; its poll votes go", async () => {
  const [leaving, other] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
  const groupId = await groupWithSeats(other, leaving);
  const ownChallenge = await challenge(leaving);
  const claimed = await challenge(other, leaving);
  const day = `test-${randomUUID()}`;
  check(
    await admin.from("poll_votes").insert([
      { poll: day, voter: leaving.id, user_id: leaving.id, choice: 1 },
      { poll: day, voter: other.id, user_id: other.id, choice: 0 },
    ]),
    "votes",
  );

  const res = await deleteAccount(leaving);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });

  assert.deepEqual([await accountExists(leaving.id), await profileExists(leaving.id)], [false, false]);
  const seats = check(
    await admin.from("group_members").select("user_id, name").eq("match_id", groupId).order("name"),
    "seats",
  );
  assert.deepEqual(seats, [
    { user_id: leaving.id, name: "Deleted GM" },
    { user_id: other.id, name: "Host" },
  ]);
  const challenges = check(await admin.from("challenges").select("id").in("id", [ownChallenge, claimed]), "challenges");
  assert.deepEqual(challenges, [{ id: claimed }], "their own challenge went; the one they took stays");
  const tries = check(
    await admin.from("challenge_attempts").select("user_id, name, avatar").eq("challenge_id", claimed),
    "tries",
  );
  assert.deepEqual(tries, [{ user_id: null, name: "Deleted GM", avatar: null }]);
  const votes = check(await admin.from("poll_votes").select("voter").eq("poll", day), "votes");
  assert.deepEqual(votes, [{ voter: other.id }]);
  // The other player is untouched.
  assert.deepEqual([await accountExists(other.id), await profileExists(other.id)], [true, true]);
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a bot's account can't be deleted (400) and stays", async () => {
  // The local stack may already have the bot accounts (made by the bots' own code); if not, the test makes
  // this one and removes it afterwards. Either way it isn't changed: the token is minted, not signed in for.
  const botId = BOT_IDS[BOT_IDS.length - 1];
  const made = !(await accountExists(botId));
  if (made) {
    const created = await admin.auth.admin.createUser({
      id: botId,
      email: `${randomUUID()}@example.test`,
      email_confirm: true,
    });
    if (created.error) throw new Error(`createUser: ${created.error.message}`);
  }
  try {
    assert.deepEqual(await errorOf(await deleteAccount(localTokenFor(botId))), {
      status: 400,
      error: "Not for this account.",
    });
    assert.deepEqual([await accountExists(botId), await profileExists(botId)], [true, true]);
  } finally {
    if (made) await admin.auth.admin.deleteUser(botId);
  }
});

test("an account that's already deleted can't be deleted again (401)", async () => {
  const player = await newSignedInPlayer();
  const { error } = await admin.auth.admin.deleteUser(player.id);
  if (error) throw new Error(`delete: ${error.message}`);
  assert.equal((await errorOf(await deleteAccount(player))).status, 401);
});

test("a signed-out visitor can't delete anything (401)", async () => {
  assert.deepEqual(await errorOf(await deleteAccount(null)), { status: 401, error: "Sign in first." });
});
