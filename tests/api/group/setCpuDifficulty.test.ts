/**
 * Action: the host changes the level of a CPU seat in a waiting group (POST
 * /api/group, { op: "set_cpu_difficulty", id, userId, difficulty }). The seat
 * keeps its number and UUID; its id and name take the new level. Runs against
 * the local Supabase stack: real sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupWith, guestJoins, guestPost, membersOf, playerSeat, type Seat } from "../../helpers/groupApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const setLevel = (id: unknown, userId: unknown, difficulty: unknown, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "set_cpu_difficulty", id, userId, difficulty }, player));

/** A CPU seat as add_cpu makes one: "cpu-<tier>-<uuid>", "CPU <n> (<Level>)". */
const cpuAt = (num: number, tier: string): Seat & { uuid: string } => {
  const uuid = randomUUID();
  return { id: `cpu-${tier}-${uuid}`, name: `CPU ${num} (${DIFFICULTY_LABELS[tier]})`, cpu: true, uuid };
};

const seatsOf = async (id: string) => (await membersOf(id)).map((m) => [m.user_id, m.name]);

describe("set_cpu_difficulty", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host moves a CPU to another level: same seat number and UUID, new level in its id and name", async () => {
    const cpu = cpuAt(2, "starter");
    const group = await groupWith({ others: [cpu], size: 4 });
    const res = await setLevel(group.id, cpu.id, "hall-of-fame", group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await seatsOf(group.id), [
      [group.host.id, "Host GM"],
      [`cpu-hall-of-fame-${cpu.uuid}`, `CPU 2 (${DIFFICULTY_LABELS["hall-of-fame"]})`],
    ]);
    assert.equal((await groupRow(group.id)).version, 1);
  });

  test("a CPU seat from before the seven levels (cpu-hard-…) takes a new level the same way", async () => {
    const cpu = cpuAt(1, "hard");
    const group = await groupWith({ others: [cpu], size: 4 });
    assert.equal((await setLevel(group.id, cpu.id, "rookie", group.host)).status, 200);
    assert.deepEqual((await seatsOf(group.id))[1], [`cpu-rookie-${cpu.uuid}`, `CPU 1 (${DIFFICULTY_LABELS.rookie})`]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a member who isn't the host can't change a CPU's level (403) and it keeps its level", async () => {
    const other = await playerSeat();
    const cpu = cpuAt(1, "starter");
    const group = await groupWith({ others: [other, cpu], size: 4 });
    assert.deepEqual(await errorOf(await setLevel(group.id, cpu.id, "legend", other.player)), {
      status: 403,
      error: "Only the host can change CPU difficulty.",
    });
    assert.deepEqual((await seatsOf(group.id))[2], [cpu.id, cpu.name]);
    assert.equal((await groupRow(group.id)).version, 0);
  });

  test("a guest in the lobby can't change a CPU's level (403)", async () => {
    const cpu = cpuAt(1, "starter");
    const group = await groupWith({ others: [cpu], size: 4 });
    const guest = await guestJoins(group.id);
    const res = await POST(
      guestPost({ op: "set_cpu_difficulty", id: group.id, userId: cpu.id, difficulty: "legend" }, guest),
    );
    assert.equal((await errorOf(res)).status, 403);
    assert.deepEqual((await seatsOf(group.id))[1], [cpu.id, cpu.name]);
  });

  test("a human GM's seat can't be given a CPU level (404) and keeps its id", async () => {
    const other = await playerSeat("Human");
    const group = await groupWith({ others: [other], size: 4 });
    assert.deepEqual(await errorOf(await setLevel(group.id, other.id, "legend", group.host)), {
      status: 404,
      error: "CPU not found.",
    });
    assert.deepEqual((await seatsOf(group.id))[1], [other.id, "Human"]);
  });

  test("a CPU's level can't change once the draft has started (400)", async () => {
    const cpu = cpuAt(1, "starter");
    const group = await groupWith({ others: [cpu], status: "active" });
    assert.deepEqual(await errorOf(await setLevel(group.id, cpu.id, "legend", group.host)), {
      status: 400,
      error: "Draft has already started.",
    });
    assert.deepEqual((await seatsOf(group.id))[1], [cpu.id, cpu.name]);
  });

  test("the host of an Online (public) lobby can't change a CPU's level (400)", async () => {
    const cpu = cpuAt(1, "starter");
    const group = await groupWith({ others: [cpu], size: 4, visibility: "public" });
    assert.equal((await errorOf(await setLevel(group.id, cpu.id, "legend", group.host))).status, 400);
    assert.deepEqual((await seatsOf(group.id))[1], [cpu.id, cpu.name]);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a level that isn't one of the seven is refused (400) and the CPU keeps its level", async () => {
    const cpu = cpuAt(1, "starter");
    const group = await groupWith({ others: [cpu], size: 4 });
    for (const difficulty of ["impossible", "hard", undefined, null, 7]) {
      assert.deepEqual(
        await errorOf(await setLevel(group.id, cpu.id, difficulty, group.host)),
        { status: 400, error: "Unknown CPU level." },
        JSON.stringify(difficulty),
      );
    }
    assert.deepEqual((await seatsOf(group.id))[1], [cpu.id, cpu.name]);
    assert.equal((await groupRow(group.id)).version, 0);
  });

  test("a missing or unknown CPU id names no CPU (404)", async () => {
    const cpu = cpuAt(1, "starter");
    const group = await groupWith({ others: [cpu], size: 4 });
    for (const userId of [undefined, null, `cpu-starter-${randomUUID()}`]) {
      assert.equal((await errorOf(await setLevel(group.id, userId, "legend", group.host))).status, 404, String(userId));
    }
    assert.deepEqual((await seatsOf(group.id))[1], [cpu.id, cpu.name]);
  });

  test("a group id that isn't text up to 64 characters is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(
        await errorOf(await setLevel(id, "cpu-starter-x", "legend", player)),
        { status: 400, error: "Bad match id." },
        String(id),
      );
    }
  });

  test("a group that doesn't exist is not found (404)", async () => {
    const player = await newSignedInPlayer();
    assert.equal((await errorOf(await setLevel(randomUUID(), "cpu-starter-x", "legend", player))).status, 404);
  });
});
