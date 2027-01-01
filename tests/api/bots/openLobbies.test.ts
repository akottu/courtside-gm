/**
 * Action: the bots list the open online lobbies (openOnlineLobbies, src/server/groupOps.ts), each with who has joined,
 * in one request (the members embedded), so a bot knows which lobbies it's already in. Other API files make groups at
 * the same time, so each test looks only at its own.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { ONLINE_GROUP_SIZE } from "@/domain/pvp/groupDraft";
import { useLocalStack, newSignedInPlayer } from "../../helpers/localSupabase";
import { groupWith } from "../../helpers/groupApi";

const { admin } = useLocalStack();
let openOnlineLobbies: typeof import("@/server/groupOps").openOnlineLobbies;
before(async () => {
  ({ openOnlineLobbies } = await import("@/server/groupOps"));
});

test("a public online lobby still waiting is listed with every member who has joined it", async () => {
  const a = await newSignedInPlayer("Lobby A");
  const b = await newSignedInPlayer("Lobby B");
  const group = await groupWith({
    visibility: "public",
    size: ONLINE_GROUP_SIZE,
    others: [
      { id: a.id, name: "Lobby A" },
      { id: b.id, name: "Lobby B" },
    ],
  });
  const lobby = (await openOnlineLobbies(admin)).find((l) => l.id === group.id);
  assert.ok(lobby, "the lobby is listed");
  assert.deepEqual([...lobby.memberIds].sort(), [group.host.id, a.id, b.id].sort());
  assert.equal(lobby.mode, "playoff-run");
});

test("an empty lobby is listed with no members", async () => {
  const group = await groupWith({ visibility: "public", size: ONLINE_GROUP_SIZE, hostPlays: false });
  const lobby = (await openOnlineLobbies(admin)).find((l) => l.id === group.id);
  assert.deepEqual(lobby?.memberIds, []);
});

test("a private group, a started one or one that isn't online-sized isn't a lobby", async () => {
  const hidden = await groupWith({ visibility: "private", size: ONLINE_GROUP_SIZE });
  const started = await groupWith({ visibility: "public", size: ONLINE_GROUP_SIZE, status: "active" });
  const small = await groupWith({ visibility: "public", size: 3 });
  const ids = new Set((await openOnlineLobbies(admin)).map((l) => l.id));
  for (const g of [hidden, started, small]) assert.equal(ids.has(g.id), false, g.id);
});
