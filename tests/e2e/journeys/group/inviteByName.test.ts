/**
 * Journey: inviting friends by name from New game. The host picks "A friend"
 * and Sealed List, adds two GMs in "Who are you inviting?" and starts it: the
 * game is made with both invited, each gets a notification, and the lobby
 * says it's waiting on them. One accepts (takes a seat, off the list); the
 * other declines (marked declined, the host told).
 *
 * Sad: the declined invite. Invalid input: n/a (the field only takes players
 * picked from the search; the server's checks are in
 * tests/api/group/invite.test.ts and declineInvite.test.ts).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import { openModes } from "../../../helpers/modes";
import { friendSetupUrl, groupMembers, newGm, type Gm } from "../../../helpers/playMatch";

const browser = useBrowser();

/** The group's stored invite list. */
async function invitedOf(id: string) {
  const { data, error } = await useLocalStack().admin.from("group_matches").select("invited").eq("id", id).single();
  assert.equal(error, null);
  return (data as { invited: { id: string; name: string; declined?: boolean }[] }).invited;
}

/** A player's notifications, newest last. */
async function notificationsOf(id: string) {
  const { data, error } = await useLocalStack()
    .admin.from("in_app_notifications")
    .select("type, title, link")
    .eq("user_id", id)
    .order("created_at", { ascending: true });
  assert.equal(error, null);
  return (data ?? []) as { type: string; title: string; link: string | null }[];
}

/** Waits (up to 10 s) for `check` to pass: the server's notifications are written after it answers. */
async function eventually(check: () => Promise<void>) {
  const until = Date.now() + 10_000;
  for (;;) {
    try {
      return await check();
    } catch (e) {
      if (Date.now() > until) throw e;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
}

/** Action: in "Who are you inviting?", search for `gm` by name and pick them. */
async function invite(host: Gm, gm: Gm) {
  const { page } = host.jp;
  await page.getByRole("searchbox", { name: "Invite GMs by name or username" }).fill(gm.name);
  await page
    .getByRole("button", { name: new RegExp(gm.name) })
    .first()
    .click();
  await page.getByRole("list", { name: "Invited" }).getByText(gm.name).waitFor();
}

test("the host invites two friends by name from New game: both notified, one accepts and takes a seat, one declines", async () => {
  // Starting state: a host with Sealed List open on New game's "A friend", and two friends.
  const host = await newGm(browser());
  await openModes(host.id, "sealed-list");
  const yes = await newGm(browser());
  const no = await newGm(browser());
  await host.jp.page.goto(friendSetupUrl("Sealed List"));

  // Action: invite both and start it.
  await invite(host, yes);
  await invite(host, no);
  await host.jp.page.getByRole("button", { name: "Invite 2 & set up" }).click();

  // Ending state: the lobby, waiting on both, with both on the stored list and notified.
  await host.jp.page.waitForURL(/\/group\/[0-9a-f-]{36}$/);
  const id = new URL(host.jp.page.url()).pathname.split("/").pop()!;
  await host.jp.page.getByText(/waiting for them to accept/).waitFor();
  assert.deepEqual(
    (await invitedOf(id)).map((i) => [i.id, !!i.declined]).sort(),
    [
      [yes.id, false],
      [no.id, false],
    ].sort(),
  );
  for (const gm of [yes, no]) {
    await eventually(async () =>
      assert.deepEqual(await notificationsOf(gm.id), [
        { type: "group_invite", title: `${host.name} invited you to Sealed List`, link: `/group/${id}` },
      ]),
    );
  }

  // Action: one accepts in the lobby, the other declines.
  await yes.jp.page.goto(appUrl(`/group/${id}`));
  await yes.jp.page.getByText("You’re invited. Take a seat?").waitFor();
  await yes.jp.page.getByRole("button", { name: "Accept" }).click();
  await yes.jp.page.getByRole("button", { name: "Leave" }).waitFor();
  await no.jp.page.goto(appUrl(`/group/${id}`));
  await no.jp.page.getByRole("button", { name: "Decline" }).click();
  await no.jp.page.getByText(/Declined:/).waitFor();

  // Ending state: the one who accepted is seated and off the list; the other is marked declined; the host told.
  assert.ok(
    (await groupMembers(id)).some((m) => m.user_id === yes.id),
    "the one who accepted is seated",
  );
  await eventually(async () =>
    assert.deepEqual(
      (await invitedOf(id)).map((i) => [i.id, !!i.declined]),
      [[no.id, true]],
    ),
  );
  await eventually(async () =>
    assert.ok(
      (await notificationsOf(host.id)).some((n) => n.title === `${no.name} declined your invite`),
      "the host hears about the decline",
    ),
  );
  for (const [gm, what] of [
    [host, "host"],
    [yes, "accepted"],
    [no, "declined"],
  ] as const) {
    assertNoPageErrors(gm.jp, `invite journey: ${what}`);
    await gm.jp.context.close();
  }
});
