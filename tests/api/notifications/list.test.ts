/**
 * Action: a signed-in player opens the bell menu (POST /api/notifications,
 * { op: "list", limit? }): their own notifications, newest first (20 unless
 * they ask for 1-50), and how many are unread in all.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { addNotifications, notificationsOf, type NotificationRow } from "../../helpers/guardsApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/notifications/route"));
});

const list = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(post("/api/notifications", { op: "list", ...body }, player));

async function listed(res: Response): Promise<{ notifications: NotificationRow[]; unread: number }> {
  assert.equal(res.status, 200);
  return (await res.json()) as { notifications: NotificationRow[]; unread: number };
}

/** Starting state: a player with `n` unread notifications, 1 … n minutes old. Returns the player and the ids, newest first. */
async function playerWithNotes(n: number) {
  const player = await newSignedInPlayer();
  const ids = await addNotifications(
    player.id,
    Array.from({ length: n }, () => ({})),
  );
  return { player, ids };
}

// Every test owns its players and notifications, so they run at once.
describe("list", { concurrency: true }, () => {
  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player sees their own notifications, newest first, and how many are unread", async () => {
    const [player, someoneElse] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
    const [older, newest, middle] = await addNotifications(player.id, [
      { minutesAgo: 30, title: "Older", read: true },
      { minutesAgo: 1, title: "Newest", type: "match_invite", body: "Tap to join", link: "/match/x" },
      { minutesAgo: 10, title: "Middle" },
    ]);
    await addNotifications(someoneElse.id, [{ title: "Not yours" }]);

    const { notifications, unread } = await listed(await list({}, player));
    assert.deepEqual(
      notifications.map((n) => n.id),
      [newest, middle, older],
    );
    assert.deepEqual(notifications, await notificationsOf(player.id), "each row as stored, every field");
    assert.equal(unread, 2);
  });

  test("a player with no notifications gets an empty list and 0 unread", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await listed(await list({}, player)), { notifications: [], unread: 0 });
  });

  test("with no limit, the list is the 20 newest, and the unread count still counts them all", async () => {
    const { player, ids } = await playerWithNotes(25);
    const { notifications, unread } = await listed(await list({}, player));
    assert.deepEqual(
      notifications.map((n) => n.id),
      ids.slice(0, 20),
    );
    assert.equal(unread, 25);
  });

  test("a limit of 1 returns only the newest", async () => {
    const { player, ids } = await playerWithNotes(3);
    const { notifications } = await listed(await list({ limit: 1 }, player));
    assert.deepEqual(
      notifications.map((n) => n.id),
      [ids[0]],
    );
  });

  test("a limit above 50 returns the 50 newest", async () => {
    const { player, ids } = await playerWithNotes(51);
    const { notifications } = await listed(await list({ limit: 1000 }, player));
    assert.deepEqual(
      notifications.map((n) => n.id),
      ids.slice(0, 50),
    );
  });

  test("listing doesn't mark anything read", async () => {
    const { player } = await playerWithNotes(2);
    await listed(await list({}, player));
    assert.deepEqual(
      (await notificationsOf(player.id)).map((n) => n.read),
      [false, false],
    );
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("a signed-out visitor can't list (401)", async () => {
    assert.equal((await errorOf(await list({}, null))).status, 401);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a limit that isn't a whole number from 1 up is refused (400)", async () => {
    const { player } = await playerWithNotes(1);
    for (const limit of ["abc", -1, 0, 2.5, null, "10", true, [5]]) {
      const { status, error } = await errorOf(await list({ limit }, player));
      assert.equal(status, 400, JSON.stringify(limit));
      assert.match(error, /limit/, JSON.stringify(limit));
    }
  });
});
