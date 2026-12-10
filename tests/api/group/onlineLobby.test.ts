/**
 * Action: a player looks at, or takes a seat in, the open Online lobby for The
 * Cut (POST /api/group, { op: "online_lobby", mode: "gauntlet", join? }), the
 * only mode with one (Playoff Run is played against the CPUs only). Online
 * lobbies are public, eight seats, and start on their own; with none open to
 * join, the player opens the next one, which needs The Cut open (played into
 * or bought); taking a seat in someone else's shouldn't ("Only the host needs
 * the unlocks" in docs/standards/violations.md). Runs against the local
 * Supabase stack: real sign-in, real database, the real route.
 *
 * Isolation: the route takes the oldest open lobbies of a mode, whoever made
 * them. Each test's lobbies are dated before 1970, and earlier on every call
 * (-Date.now()), so they come before any other test's lobby, including one
 * left by an earlier run; the tests here run one at a time; and every lobby a
 * test made (all hosted by this file's own profile), or that the route opened
 * for its player, is cancelled when the test ends, so no later test (here or
 * in another file) can see it.
 */
import { MODE_UNLOCK_GAMES } from "@/domain/progression/modeUnlocks";
import { afterEach, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { ONLINE_GROUP_SIZE } from "@/domain/pvp/groupDraft";
import {
  errorOf,
  localProfileNamed,
  newSignedInPlayer,
  post,
  useLocalStack,
  type TestPlayer,
} from "../../helpers/localSupabase";
import {
  groupRow,
  groupsHostedBy,
  groupWith,
  guestJoins,
  guestPost,
  membersOf,
  onlineLobbyWith,
} from "../../helpers/groupApi";
import { openModes } from "../../helpers/modes";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const lobby = (body: Record<string, unknown>, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "online_lobby", ...body }, player));

/** The profile that hosts this file's lobbies (a host needs no sign-in). */
let lobbyHost: string;
before(async () => {
  lobbyHost = await localProfileNamed("Lobby Host");
});

/** Players whose own lobbies are to go when the test ends. */
let players: string[] = [];
afterEach(async () => {
  const hosted = (await Promise.all(players.map(groupsHostedBy))).flat().map((g) => g.id);
  players = [];
  await admin.from("group_matches").update({ status: "cancelled" }).eq("host_id", lobbyHost).eq("status", "waiting");
  if (hosted.length) await admin.from("group_matches").update({ status: "cancelled" }).in("id", hosted);
});

/**
 * A new signed-in player whose own lobbies are cancelled when the test ends,
 * with The Cut open (bought) unless `cutOpen` is false.
 */
async function lobbyPlayer(cutOpen = true) {
  const player = await newSignedInPlayer();
  players.push(player.id);
  if (cutOpen) await openModes(player.id, "group-gauntlet");
  return player;
}

/**
 * Starting state: an open Online lobby for The Cut, older than any other
 * test's (`older` seconds older still), its host and `cpus` CPU seats in it.
 */
function openLobby(cpus: number, older = 0) {
  const createdAt = new Date(-Date.now() - older * 1000).toISOString();
  return onlineLobbyWith({ mode: "gauntlet", hostId: lobbyHost, cpus, createdAt });
}

const memberIds = async (id: string) => (await membersOf(id)).map((m) => m.user_id);

// One at a time: they all compete for the oldest open lobby.
describe("online_lobby", { concurrency: false }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player joins the oldest open lobby: they're in it, and it's still waiting for more", async () => {
    const [, open, player] = await Promise.all([
      openLobby(0), // newer
      openLobby(1, 60),
      lobbyPlayer(),
    ]);
    const res = await lobby({ mode: "gauntlet", join: true }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      id: open.id,
      joined: 3,
      size: ONLINE_GROUP_SIZE,
      member: true,
      started: false,
    });
    assert.deepEqual(await memberIds(open.id), [...open.seats.map((s) => s.id), player.id]);
    const row = await groupRow(open.id);
    assert.deepEqual([row.status, row.version], ["waiting", 1]);
  });

  test("a player who hasn't opened The Cut still takes a seat in the oldest open lobby", async () => {
    const [open, player] = await Promise.all([openLobby(1), lobbyPlayer(false)]);
    const res = await lobby({ mode: "gauntlet", join: true }, player);
    assert.equal(res.status, 200);
    assert.equal(((await res.json()) as { member: boolean }).member, true);
    assert.deepEqual(await memberIds(open.id), [...open.seats.map((s) => s.id), player.id]);
  });

  test("without join, a player sees the oldest open lobby and takes no seat", async () => {
    const [open, player] = await Promise.all([openLobby(2), lobbyPlayer()]);
    const res = await lobby({ mode: "gauntlet" }, player);
    assert.deepEqual(await res.json(), {
      id: open.id,
      joined: 3,
      size: ONLINE_GROUP_SIZE,
      member: false,
      started: false,
    });
    assert.equal((await membersOf(open.id)).length, 3);
    assert.deepEqual(await groupsHostedBy(player.id), [], "and no lobby is opened");
  });

  test("a player already in an open lobby gets that lobby back, not a second seat elsewhere", async () => {
    const [older, theirs, player] = await Promise.all([openLobby(1, 60), openLobby(0), lobbyPlayer()]);
    await admin.from("group_members").insert({ match_id: theirs.id, user_id: player.id, name: "Seated" });
    const res = await lobby({ mode: "gauntlet", join: true }, player);
    assert.deepEqual(await res.json(), {
      id: theirs.id,
      joined: 2,
      size: ONLINE_GROUP_SIZE,
      member: true,
      started: false,
    });
    assert.deepEqual(
      await memberIds(older.id),
      older.seats.map((s) => s.id),
    );
  });

  test("with every open lobby full, the player opens the next one, with themselves in the first seat", async () => {
    // The five oldest (all the route looks at) are full but haven't started yet.
    const [player, ...full] = await Promise.all([
      lobbyPlayer(),
      ...[0, 1, 2, 3, 4].map((i) => openLobby(ONLINE_GROUP_SIZE - 1, i)),
    ]);
    const res = await lobby({ mode: "gauntlet", join: true }, player);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { id: string };
    assert.equal(
      full.some((l) => l.id === json.id),
      false,
      "a new lobby",
    );
    assert.deepEqual(json, { id: json.id, joined: 1, size: ONLINE_GROUP_SIZE, member: true, started: false });
    const row = await groupRow(json.id);
    assert.deepEqual(
      [row.host_id, row.mode, row.format, row.visibility, row.size, row.status],
      [player.id, "gauntlet", "rounds", "public", ONLINE_GROUP_SIZE, "waiting"],
    );
    assert.deepEqual(await memberIds(json.id), [player.id]);
    for (const l of full) assert.equal((await membersOf(l.id)).length, ONLINE_GROUP_SIZE);
  });

  test("Sealed List has its own lobby: a player with it open takes a seat in a public sealed-list group", async () => {
    const player = await newSignedInPlayer();
    await openModes(player.id, "sealed-list");
    const res = await lobby({ mode: "sealed-list", join: true }, player);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { id: string; member: boolean };
    assert.equal(json.member, true);
    const row = await groupRow(json.id);
    assert.deepEqual(
      [row.mode, row.format, row.visibility, row.size],
      ["sealed-list", "sealed", "public", ONLINE_GROUP_SIZE],
    );
    assert.ok((await memberIds(json.id)).includes(player.id));
  });

  test("Read the Room has its own lobby too: one player at a time, public, eight seats", async () => {
    const player = await newSignedInPlayer();
    await openModes(player.id, "read-the-room");
    const res = await lobby({ mode: "read-the-room", join: true }, player);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { id: string; member: boolean };
    assert.equal(json.member, true);
    const row = await groupRow(json.id);
    assert.deepEqual(
      [row.mode, row.format, row.visibility, row.size],
      ["read-the-room", "rounds", "public", ONLINE_GROUP_SIZE],
    );
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("with every open lobby full, a player who hasn't opened The Cut can't open one (403), saying how to open it", async () => {
    const [player, ...full] = await Promise.all([
      lobbyPlayer(false),
      ...[0, 1, 2, 3, 4].map((i) => openLobby(ONLINE_GROUP_SIZE - 1, i)),
    ]);
    assert.deepEqual(await errorOf(await lobby({ mode: "gauntlet", join: true }, player)), {
      status: 403,
      error: `The Cut is locked: play ${MODE_UNLOCK_GAMES} Standard games, then unlock it in the Shop.`,
    });
    assert.deepEqual(await groupsHostedBy(player.id), []);
    for (const l of full) assert.equal((await membersOf(l.id)).length, ONLINE_GROUP_SIZE);
  });

  test("a guest can't look for or join an Online lobby (403) and takes no seat", async () => {
    const [open, elsewhere] = await Promise.all([openLobby(0), groupWith({ size: 4 })]);
    const guest = await guestJoins(elsewhere.id);
    const res = await POST(guestPost({ op: "online_lobby", mode: "gauntlet", join: true }, guest));
    assert.deepEqual(await errorOf(res), {
      status: 403,
      error: "Guests can't do that. Sign in to create or manage games.",
    });
    assert.deepEqual(
      await memberIds(open.id),
      open.seats.map((s) => s.id),
    );
  });

  test("a signed-out visitor can't join one (401)", async () => {
    const open = await openLobby(0);
    assert.equal((await errorOf(await lobby({ mode: "gauntlet", join: true }, null))).status, 401);
    assert.deepEqual(
      await memberIds(open.id),
      open.seats.map((s) => s.id),
    );
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a mode other than The Cut, Sealed List, Read the Room and Tag Team (a Playoff Run, an unknown one, none) is refused (400): no seat taken, no lobby opened", async () => {
    const [open, player] = await Promise.all([openLobby(0), lobbyPlayer()]);
    await openModes(player.id, "playoff-run");
    for (const mode of ["playoff-run", "bogus", undefined, 5]) {
      assert.deepEqual(
        await errorOf(await lobby({ mode, join: true }, player)),
        { status: 400, error: "Only The Cut, Sealed List, Read the Room and Tag Team have Online lobbies." },
        String(mode),
      );
    }
    assert.deepEqual(
      await memberIds(open.id),
      open.seats.map((s) => s.id),
    );
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test("a join flag that isn't true is read as a look: no seat is taken and no lobby opened", async () => {
    const [open, player] = await Promise.all([openLobby(0), lobbyPlayer()]);
    for (const join of [false, 0, null, ""]) {
      assert.equal((await lobby({ mode: "gauntlet", join }, player)).status, 200, String(join));
    }
    assert.deepEqual(
      await memberIds(open.id),
      open.seats.map((s) => s.id),
    );
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });
});
