/**
 * Journey: getting to your own public page (/u/<username>), where others see
 * your header. From the account menu ("View my profile"), or from the address
 * under your name on your profile page, which now shows your header behind
 * you as the public page does.
 *
 * Sad path n/a: every player gets a username on first load, so the menu item
 * is always there once the profile has loaded. Invalid input n/a: nothing is
 * typed.
 */
import { test } from "node:test";
import { buildStyle } from "@/domain/progression/cosmetics";
import { assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { eventually, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

type Names = { display_name: string; username: string | null };

test("the account menu's View my profile opens your public page", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/" });
  const me = await eventually(
    () => profileRow<Names>(id, "display_name, username"),
    (r) => !!r?.username,
    "the player has a username",
  );
  await jp.page.reload();
  await jp.page.getByRole("button", { name: "Account menu" }).click();
  await jp.page.getByRole("menuitem", { name: "View my profile" }).click();
  await jp.page.waitForURL(new RegExp(`/u/${me!.username}$`));
  await jp.page.getByRole("heading", { level: 1, name: me!.display_name }).waitFor();
  assertNoPageErrors(jp, "View my profile");
  await jp.context.close();
});

test("on your profile page, wearing a header, your address under your name opens your public page", async () => {
  const { jp, id } = await playerWith(browser(), {
    profile: { avatar_url: buildStyle({ avatar: null, header: "aurora" }) },
    path: "/profile",
  });
  const me = await eventually(
    () => profileRow<Names>(id, "display_name, username"),
    (r) => !!r?.username,
    "the player has a username",
  );
  await jp.page.reload();
  await jp.page.getByRole("link", { name: `courtsidegm.com/u/${me!.username}` }).click();
  await jp.page.waitForURL(new RegExp(`/u/${me!.username}$`));
  await jp.page.getByRole("heading", { level: 1, name: me!.display_name }).waitFor();
  assertNoPageErrors(jp, "profile address link");
  await jp.context.close();
});
