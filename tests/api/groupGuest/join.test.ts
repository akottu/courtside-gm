/**
 * Action: someone without an account joins a waiting group as a guest, or
 * rejoins as the guest they were (POST /api/group/guest, { matchId, guestName,
 * rejoinCode? }). A guest gets an id and a secret token for later moves, and
 * a short rejoin code: rejoining needs the name and that code, so nobody else
 * can take a guest over by typing their name. Runs against the local Supabase
 * stack: the real database and the real route (no sign-in: it's public).
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { errorOf, post, useLocalStack } from "../../helpers/localSupabase";
import { cpuSeat, groupRow, groupWith, membersOf, playerSeat } from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/guest/route"));
});

interface Joined {
  guestId: string;
  guestToken: string;
  name: string;
  rejoinCode: string;
  rejoined?: boolean;
}

const guest = (body: unknown) => POST(post("/api/group/guest", body));

async function joined(body: unknown): Promise<Joined> {
  const res = await guest(body);
  const json = (await res.json()) as Joined;
  assert.equal(res.status, 200, JSON.stringify(json));
  return json;
}

async function tokensOf(matchId: string) {
  const { data } = await admin.from("guest_tokens").select("guest_id, token, name").eq("match_id", matchId);
  return (data ?? []) as { guest_id: string; token: string; name: string }[];
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const NAME_TAKEN = {
  error: "That name is taken in this game. Enter your rejoin code, or pick another name.",
  needsCode: true,
};

describe("guest join", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a guest joins a waiting group: a seat under their name, a stored token, and a rejoin code", async () => {
    const group = await groupWith({ size: 4 });
    const before = (await groupRow(group.id)).last_move_at as string;
    const json = await joined({ matchId: group.id, guestName: "Visitor" });
    assert.match(json.guestId, new RegExp(`^guest-${UUID}$`));
    assert.match(json.guestToken, new RegExp(`^${UUID}$`));
    assert.match(json.rejoinCode, /^[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(json.name, "Visitor");
    assert.deepEqual(await tokensOf(group.id), [{ guest_id: json.guestId, token: json.guestToken, name: "Visitor" }]);
    assert.deepEqual(
      (await membersOf(group.id)).map((m) => [m.user_id, m.name, m.cpu]),
      [
        [group.host.id, "Host GM", false],
        [json.guestId, "Visitor", false],
      ],
    );
    const row = await groupRow(group.id);
    assert.ok((row.last_move_at as string) > before, "the host's lobby is told to refresh");
    assert.equal(row.status, "waiting");
  });

  test("a guest's name is trimmed and cut to 20 characters", async () => {
    const group = await groupWith({ size: 4 });
    const json = await joined({ matchId: group.id, guestName: "   A very long guest name indeed   " });
    assert.equal(json.name, "A very long guest na");
    assert.equal((await membersOf(group.id))[1].name, "A very long guest na");
  });

  test("a guest rejoins with their name and rejoin code (any case, spaces or dashes): the same guest, no new seat", async () => {
    const group = await groupWith({ size: 4 });
    const first = await joined({ matchId: group.id, guestName: "Visitor" });
    const typed = `${first.rejoinCode.slice(0, 3).toLowerCase()}- ${first.rejoinCode.slice(3)}`;
    const again = await joined({ matchId: group.id, guestName: "Visitor", rejoinCode: typed });
    assert.deepEqual(again, { ...first, rejoined: true });
    assert.equal((await membersOf(group.id)).length, 2);
    assert.equal((await tokensOf(group.id)).length, 1);
  });

  test("a guest can rejoin after the draft has started", async () => {
    const group = await groupWith({ size: 2 });
    const first = await joined({ matchId: group.id, guestName: "Visitor" });
    await admin.from("group_matches").update({ status: "active" }).eq("id", group.id);
    const again = await joined({ matchId: group.id, guestName: "Visitor", rejoinCode: first.rejoinCode });
    assert.equal(again.guestId, first.guestId);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a guest can't join a draft that has started (400) and no seat or token is made", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active" });
    assert.deepEqual(await errorOf(await guest({ matchId: group.id, guestName: "Visitor" })), {
      status: 400,
      error: "This draft has already started.",
    });
    assert.equal((await membersOf(group.id)).length, 2);
    assert.deepEqual(await tokensOf(group.id), []);
  });

  test("a guest can't join a full group (400)", async () => {
    const group = await groupWith({ others: [cpuSeat()], size: 2 });
    assert.deepEqual(await errorOf(await guest({ matchId: group.id, guestName: "Visitor" })), {
      status: 400,
      error: "This match is full.",
    });
    assert.equal((await membersOf(group.id)).length, 2);
    assert.deepEqual(await tokensOf(group.id), []);
  });

  test("a name another guest has here can't be taken without their code (409, asks for the code)", async () => {
    const group = await groupWith({ size: 4 });
    const first = await joined({ matchId: group.id, guestName: "Visitor" });
    const res = await guest({ matchId: group.id, guestName: "  Visitor " });
    assert.deepEqual([res.status, await res.json()], [409, NAME_TAKEN]);
    assert.deepEqual(
      (await membersOf(group.id)).map((m) => m.user_id),
      [group.host.id, first.guestId],
    );
  });

  test("a wrong rejoin code doesn't let anyone take a guest over (403) and gives away nothing", async () => {
    const group = await groupWith({ size: 4 });
    const first = await joined({ matchId: group.id, guestName: "Visitor" });
    const wrong = first.rejoinCode === "AAAAAA" ? "BBBBBB" : "AAAAAA";
    const res = await guest({ matchId: group.id, guestName: "Visitor", rejoinCode: wrong });
    assert.deepEqual(
      [res.status, await res.json()],
      [403, { error: "That rejoin code doesn't match.", needsCode: true }],
    );
    assert.equal((await membersOf(group.id)).length, 2);
  });

  test(
    "after a guest leaves and a new guest takes the name, a third can't take it without the new guest's code (409)",
    { todo: "violations.md: two guest tokens with one name in a group turn off the guest name check" },
    async () => {
      const group = await groupWith({ size: 6 });
      const gone = await joined({ matchId: group.id, guestName: "Sam" });
      await admin.from("group_members").delete().eq("match_id", group.id).eq("user_id", gone.guestId); // left
      const sam = await joined({ matchId: group.id, guestName: "Sam" });
      const res = await guest({ matchId: group.id, guestName: "Sam" });
      assert.deepEqual([res.status, await res.json()], [409, NAME_TAKEN]);
      assert.deepEqual(
        (await membersOf(group.id)).map((m) => m.user_id),
        [group.host.id, sam.guestId],
      );
    },
  );

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing group or name, or a name under 2 characters once trimmed, is refused (400)", async () => {
    const group = await groupWith({ size: 4 });
    for (const body of [
      {},
      { matchId: group.id },
      { guestName: "Visitor" },
      { matchId: group.id, guestName: "" },
      { matchId: group.id, guestName: "   x  " },
      null,
      "not json {",
    ]) {
      assert.equal((await errorOf(await guest(body))).status, 400, JSON.stringify(body));
    }
    assert.equal((await membersOf(group.id)).length, 1);
    assert.deepEqual(await tokensOf(group.id), []);
  });

  test("a group that doesn't exist is not found (404)", async () => {
    for (const matchId of [randomUUID(), "not-a-group-id"]) {
      assert.deepEqual(
        await errorOf(await guest({ matchId, guestName: "Visitor" })),
        { status: 404, error: "Match not found." },
        matchId,
      );
    }
  });

  test(
    "a name that isn't text is refused (400) and no seat is made",
    { todo: "violations.md: a guest name that isn't text is a 500" },
    async () => {
      const group = await groupWith({ size: 4 });
      for (const guestName of [12345, ["Visitor"], { name: "Visitor" }]) {
        assert.equal(
          (await errorOf(await guest({ matchId: group.id, guestName }))).status,
          400,
          JSON.stringify(guestName),
        );
      }
      assert.equal((await membersOf(group.id)).length, 1);
    },
  );
});
