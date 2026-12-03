/**
 * Journey: the "Daily email updates" switch on /profile (NotificationPrefs →
 * profiles.email_notifications). New players get the emails; turning the
 * switch off stores the change and it stays off after a reload; turning it
 * back on stores that too.
 *
 * No sad or invalid path through the screen: the switch only ever writes the
 * signed-in player's own true/false (another player's row is refused by
 * row-level security: tests/db/profiles).
 */
import { test } from "node:test";
import { assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { eventually, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

type Setting = { email_notifications: boolean };

test("a player turns daily emails off: it's stored, and the switch is still off after a reload", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/profile" });
  // New players get the emails: the switch loads on.
  await jp.page.getByRole("switch", { name: "Daily email updates", checked: true }).click();
  await eventually(
    () => profileRow<Setting>(id, "email_notifications"),
    (r) => r?.email_notifications === false,
    "emails are off",
  );
  await jp.page.reload();
  await jp.page.getByRole("switch", { name: "Daily email updates", checked: false }).waitFor();
  assertNoPageErrors(jp, "emails off");
  await jp.context.close();
});

test("a player who turned daily emails off turns them back on: it's stored, and the switch is on after a reload", async () => {
  const { jp, id } = await playerWith(browser(), { profile: { email_notifications: false }, path: "/profile" });
  const toggle = jp.page.getByRole("switch", { name: "Daily email updates", checked: false });
  await toggle.click();
  await eventually(
    () => profileRow<Setting>(id, "email_notifications"),
    (r) => r?.email_notifications === true,
    "emails are on",
  );
  await jp.page.reload();
  await jp.page.getByRole("switch", { name: "Daily email updates", checked: true }).waitFor();
  assertNoPageErrors(jp, "emails on");
  await jp.context.close();
});
