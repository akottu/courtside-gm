/**
 * Journey: getting between your profile, the shop and your own public page
 * (/u/<username>), where others see your header. "View my profile" is on your
 * profile page (under your name, which shows your header behind you as the
 * public page does) and in the shop; your public page links back to both.
 *
 * Sad path n/a: every player gets a username on first load, so the links are
 * always there once the profile has loaded. Invalid input n/a: nothing is
 * typed.
 */
import { test } from "node:test";
import { buildStyle } from "@/domain/progression/cosmetics";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { eventually, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

type Names = { display_name: string; username: string | null };

const named = (id: string) =>
  eventually(
    () => profileRow<Names>(id, "display_name, username"),
    (r) => !!r?.username,
    "the player has a username",
  );

test("on your profile page, wearing a header, View my profile opens your public page", async () => {
  const { jp, id } = await playerWith(browser(), {
    profile: { avatar_url: buildStyle({ avatar: null, header: "aurora" }) },
    path: "/profile",
  });
  const me = await named(id);
  await jp.page.reload();
  await jp.page.getByRole("link", { name: "View my profile", exact: true }).click();
  await jp.page.waitForURL(new RegExp(`/u/${me!.username}$`));
  await jp.page.getByRole("heading", { level: 1, name: me!.display_name }).waitFor();
  assertNoPageErrors(jp, "profile page link");
  await jp.context.close();
});

test("the shop's View my profile opens your public page, and its Shop link comes back", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/shop" });
  const me = await named(id);
  await jp.page.reload();
  await jp.page.getByRole("link", { name: "View my profile", exact: true }).click();
  await jp.page.waitForURL(new RegExp(`/u/${me!.username}$`));
  await jp.page.getByRole("heading", { level: 1, name: me!.display_name }).waitFor();
  await jp.page.getByRole("link", { name: "Shop", exact: true }).click();
  await jp.page.waitForURL(/\/shop$/);
  await jp.page.getByRole("heading", { level: 1, name: "Shop" }).waitFor();
  assertNoPageErrors(jp, "shop and public page links");
  await jp.context.close();
});

test("your public page's Edit profile goes to your profile page", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/" });
  const me = await named(id);
  await jp.page.goto(appUrl(`/u/${me!.username}`));
  await jp.page.getByRole("link", { name: "Edit profile", exact: true }).click();
  await jp.page.waitForURL(/\/profile$/);
  assertNoPageErrors(jp, "public page Edit profile");
  await jp.context.close();
});
