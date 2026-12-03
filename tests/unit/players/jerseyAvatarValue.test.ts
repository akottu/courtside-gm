/**
 * Action: choosing a legend's jersey as your picture (jerseyAvatarValue, used by
 * AvatarPicker, the achievement rewards and the bot wardrobe) builds the text
 * stored in profiles.avatar_url.
 *
 * Sad path: none, it's a formatter and nothing is refused (whether the jersey
 * is owned is checked by the purchase route). Invalid input: none, the player
 * always comes from AVATAR_PLAYERS and the team from that player's teams.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { jerseyAvatarPlayer, jerseyAvatarValue } from "@/domain/players/jerseyAvatar";
import { realPlayer } from "../../helpers/coreProgression";

const multiTeam = realPlayer((p) => p.teams.length >= 3, "player with three teams");

test("a jersey with no team chosen is stored as 'jersey:<id>:<first team>'", () => {
  assert.equal(jerseyAvatarValue(multiTeam), `jersey:${multiTeam.id}:${multiTeam.teams[0]}`);
});

test("a jersey from a later team is stored with that team", () => {
  assert.equal(jerseyAvatarValue(multiTeam, multiTeam.teams[2]), `jersey:${multiTeam.id}:${multiTeam.teams[2]}`);
});

test("the stored value reads back as the same player in the chosen team's jersey", () => {
  const team = multiTeam.teams[1];
  const back = jerseyAvatarPlayer(jerseyAvatarValue(multiTeam, team));
  assert.equal(back?.id, multiTeam.id);
  assert.equal(back?.teams[0], team);
});
