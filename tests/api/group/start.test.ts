/**
 * Action: the host starts a waiting group's draft (POST /api/group,
 * { op: "start", id }). Runs against the local Supabase stack: real sign-in,
 * real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { ASYNC_MOVE_MS } from "@/domain/pvp/pvp";
import { errorOf, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  cpuSeat,
  draftFor,
  groupRow,
  groupWith,
  guestJoins,
  guestPost,
  listsOf,
  membersOf,
  playerSeat,
  withCompetingWrite,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const start = (id: unknown, player: TestPlayer | null) => POST(post("/api/group", { op: "start", id }, player));

// Each test owns its group and players, so they run side by side.
describe("start", { concurrency: true }, () => {
  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the host starts a sealed group: it's active with every member seated in join order and a day to send lists", async () => {
    const other = await playerSeat("Second GM");
    const group = await groupWith({ others: [other], size: 4 });
    const before = Date.now();
    const res = await start(group.id, group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const row = await groupRow(group.id);
    assert.equal(row.status, "active");
    assert.equal(row.version, 1);
    assert.equal(row.size, 2, "the size shrinks to the GMs who joined");
    assert.deepEqual(row.state, draftFor(group.seed, group.seats, "sealed"), "the draft drawn from the group's seed");
    const deadline = new Date(row.list_deadline as string).getTime();
    assert.ok(deadline >= before + ASYNC_MOVE_MS && deadline <= Date.now() + ASYNC_MOVE_MS, String(row.list_deadline));
  });

  test("starting a sealed group with a CPU seat sends the CPU's list straight away", async () => {
    const cpu = cpuSeat();
    const group = await groupWith({ others: [cpu] });
    assert.equal((await start(group.id, group.host)).status, 200);
    const lists = await listsOf(group.id);
    assert.deepEqual(
      lists.map((l) => l.user_id),
      [cpu.id],
    );
    assert.equal((lists[0].list as unknown[]).length, (await groupRow(group.id)).state!.pool.length);
    assert.deepEqual(
      (await membersOf(group.id)).map((m) => [m.user_id, m.submitted]),
      [
        [group.host.id, false],
        [cpu.id, true],
      ],
    );
  });

  test("the host starts a round-by-round group: the first player is up, with a bid clock", async () => {
    const group = await groupWith({ others: [await playerSeat()], format: "rounds" });
    assert.equal((await start(group.id, group.host)).status, 200);
    const row = await groupRow(group.id);
    assert.equal(row.status, "active");
    assert.deepEqual(row.state, draftFor(group.seed, group.seats, "rounds"));
    assert.ok(row.round_deadline, "a bid clock is set");
    assert.equal(row.list_deadline, null);
  });

  // ── Sad path: valid request, not allowed ──────────────────────────────────────

  test("a member who isn't the host can't start the draft (403) and it stays waiting", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other] });
    assert.deepEqual(await errorOf(await start(group.id, other.player)), {
      status: 403,
      error: "Only the host can start the draft.",
    });
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version, row.state], ["waiting", 0, null]);
  });

  test("a guest can't start a draft (403), even one they're in, and it stays waiting", async () => {
    const group = await groupWith({ size: 3 });
    const guest = await guestJoins(group.id);
    const before = (await groupRow(group.id)).version;
    const res = await POST(guestPost({ op: "start", id: group.id }, guest));
    assert.deepEqual(await errorOf(res), {
      status: 403,
      error: "Guests can't do that. Sign in to create or manage games.",
    });
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["waiting", before]);
  });

  test("a host alone in the group can't start it (400)", async () => {
    const group = await groupWith();
    assert.equal((await errorOf(await start(group.id, group.host))).status, 400);
    assert.equal((await groupRow(group.id)).status, "waiting");
  });

  test("a draft that has already started can't be started again (400) and keeps its state", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active" });
    assert.deepEqual(await errorOf(await start(group.id, group.host)), {
      status: 400,
      error: "This draft has already started.",
    });
    const row = await groupRow(group.id);
    assert.deepEqual([row.version, row.state], [0, group.state]);
  });

  test("an Online (public) lobby can't be started by its host (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], visibility: "public" });
    assert.equal((await errorOf(await start(group.id, group.host))).status, 400);
    assert.equal((await groupRow(group.id)).status, "waiting");
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a group id that isn't text up to 64 characters is refused (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()] });
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(await errorOf(await start(id, group.host)), { status: 400, error: "Bad match id." }, String(id));
    }
    assert.equal((await groupRow(group.id)).status, "waiting");
  });

  test(
    "a group id that isn't a UUID is refused (400) without the database's error",
    { todo: "violations.md: a group id that isn't a UUID is a 500 with the database's error" },
    async () => {
      const group = await groupWith({ others: [await playerSeat()] });
      for (const id of ["abc", "not-a-group-id"]) {
        assert.deepEqual(await errorOf(await start(id, group.host)), { status: 400, error: "Bad match id." }, id);
      }
      assert.equal((await groupRow(group.id)).status, "waiting");
    },
  );

  test("a group that doesn't exist is not found (404)", async () => {
    const group = await groupWith();
    assert.equal((await errorOf(await start(randomUUID(), group.host))).status, 404);
  });
});

// ── Race (run alone: it wraps fetch) ─────────────────────────────────────────

test("when someone joins just as the host starts, the start is refused (409), the join stands and no lists are written", async () => {
  const group = await groupWith({ others: [cpuSeat()], size: 3 });
  const joiner = await playerSeat("Late GM");
  const res = await withCompetingWrite(
    { method: "PATCH", table: "group_matches", groupId: group.id },
    async () => {
      // A real join landing first: their seat, and the version moved on.
      await admin.from("group_members").insert({ match_id: group.id, user_id: joiner.id, name: joiner.name });
      await admin.from("group_matches").update({ version: 1 }).eq("id", group.id);
    },
    () => start(group.id, group.host),
  );
  assert.deepEqual(await errorOf(res), { status: 409, error: "Someone just joined. Try again." });
  const row = await groupRow(group.id);
  assert.deepEqual([row.status, row.version, row.state], ["waiting", 1, null]);
  assert.equal((await membersOf(group.id)).length, 3);
  assert.deepEqual(await listsOf(group.id), [], "the CPU's list isn't sent for a draft that didn't start");
});
