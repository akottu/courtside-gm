/**
 * Action: a signed-in player marks notifications read (POST
 * /api/notifications, { op: "mark_read", id } for one, { all: true } for all
 * of theirs). Only their own notifications change.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { addNotifications, unreadOf } from "../../helpers/guardsApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/notifications/route"));
});

const markRead = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(post("/api/notifications", { op: "mark_read", ...body }, player));

/** Starting state: a player with three unread notifications (ids newest first). */
async function playerWithUnread() {
  const player = await newSignedInPlayer();
  const ids = await addNotifications(player.id, [{}, {}, {}]);
  return { player, ids };
}

async function ok(res: Response) {
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
}

// Every test owns its players and notifications, so they run at once.
describe("mark_read", { concurrency: true }, () => {
  // ── Happy path ────────────────────────────────────────────────────────────────

  test("marking one notification read marks that one only", async () => {
    const { player, ids } = await playerWithUnread();
    await ok(await markRead({ id: ids[1] }, player));
    assert.deepEqual(await unreadOf(player.id), [ids[0], ids[2]]);
  });

  test("marking all read marks every one of the player's notifications, and no one else's", async () => {
    const [{ player }, other] = await Promise.all([playerWithUnread(), playerWithUnread()]);
    await ok(await markRead({ all: true }, player));
    assert.deepEqual(await unreadOf(player.id), []);
    assert.deepEqual(await unreadOf(other.player.id), other.ids);
  });

  test("marking an already-read notification read again is fine and changes nothing else", async () => {
    const player = await newSignedInPlayer();
    const [read, unread] = await addNotifications(player.id, [{ read: true }, {}]);
    await ok(await markRead({ id: read }, player));
    assert.deepEqual(await unreadOf(player.id), [unread]);
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("a player can't mark someone else's notification read: it stays unread", async () => {
    const [{ player }, owner] = await Promise.all([playerWithUnread(), playerWithUnread()]);
    await markRead({ id: owner.ids[0] }, player);
    assert.deepEqual(await unreadOf(owner.player.id), owner.ids);
  });

  test("a signed-out visitor can't mark anything read (401): it stays unread", async () => {
    const { player, ids } = await playerWithUnread();
    assert.equal((await errorOf(await markRead({ id: ids[0] }, null))).status, 401);
    assert.equal((await errorOf(await markRead({ all: true }, null))).status, 401);
    assert.deepEqual(await unreadOf(player.id), ids);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a mark_read with neither an id nor all changes nothing", async () => {
    const { player, ids } = await playerWithUnread();
    await markRead({}, player);
    await markRead({ all: false }, player);
    assert.deepEqual(await unreadOf(player.id), ids);
  });

  test(
    "an id that isn't a notification id is refused (400)",
    { todo: "violations.md: mark_read ignores bad input and database errors" },
    async () => {
      const { player, ids } = await playerWithUnread();
      for (const id of ["not-a-uuid", 5, { id: ids[0] }]) {
        assert.equal((await errorOf(await markRead({ id }, player))).status, 400, JSON.stringify(id));
      }
      assert.deepEqual(await unreadOf(player.id), ids);
    },
  );

  test(
    "an `all` that isn't true is refused (400) and marks nothing",
    { todo: "violations.md: mark_read ignores bad input and database errors" },
    async () => {
      const { player, ids } = await playerWithUnread();
      for (const all of ["false", 1, "yes"]) {
        assert.equal((await errorOf(await markRead({ all }, player))).status, 400, JSON.stringify(all));
      }
      assert.deepEqual(await unreadOf(player.id), ids);
    },
  );
});
