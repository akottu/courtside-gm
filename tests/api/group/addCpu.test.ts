/**
 * Action: the host fills a seat in a waiting group with a CPU GM (POST
 * /api/group, { op: "add_cpu", id, difficulty? }). Runs against the local
 * Supabase stack: real sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { cpuSeat, groupRow, groupWith, guestJoins, guestPost, membersOf, playerSeat } from "../../helpers/groupApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const addCpu = (id: unknown, player: TestPlayer | null, extra: Record<string, unknown> = {}) =>
  POST(post("/api/group", { op: "add_cpu", id, ...extra }, player));

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

describe("add_cpu", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host adds a CPU with no level given: a Starter CPU takes the next seat and the version moves on", async () => {
    const group = await groupWith({ size: 4 });
    const res = await addCpu(group.id, group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const members = await membersOf(group.id);
    assert.equal(members.length, 2);
    const cpu = members[1];
    assert.match(cpu.user_id, new RegExp(`^cpu-starter-${UUID}$`));
    assert.deepEqual([cpu.name, cpu.cpu], [`CPU 1 (${DIFFICULTY_LABELS.starter})`, true]);
    assert.equal((await groupRow(group.id)).version, 1);
  });

  test("the host adds a CPU at a chosen level: its id and name carry that level", async () => {
    const group = await groupWith({ size: 4 });
    assert.equal((await addCpu(group.id, group.host, { difficulty: "legend" })).status, 200);
    const cpu = (await membersOf(group.id))[1];
    assert.match(cpu.user_id, new RegExp(`^cpu-legend-${UUID}$`));
    assert.equal(cpu.name, `CPU 1 (${DIFFICULTY_LABELS.legend})`);
  });

  test("a new CPU is numbered past the highest CPU already seated, so a kicked CPU's number isn't reused", async () => {
    const group = await groupWith({ others: [{ ...cpuSeat(), name: "CPU 3 (Pro)" }], size: 4 });
    assert.equal((await addCpu(group.id, group.host, { difficulty: "pro" })).status, 200);
    assert.deepEqual(
      (await membersOf(group.id)).map((m) => m.name),
      ["Host GM", "CPU 3 (Pro)", `CPU 4 (${DIFFICULTY_LABELS.pro})`],
    );
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a member who isn't the host can't add a CPU (403) and no seat is taken", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], size: 4 });
    assert.deepEqual(await errorOf(await addCpu(group.id, other.player)), {
      status: 403,
      error: "Only the host can add CPUs.",
    });
    assert.equal((await membersOf(group.id)).length, 2);
    assert.equal((await groupRow(group.id)).version, 0);
  });

  test("a guest in the lobby can't add a CPU (403)", async () => {
    const group = await groupWith({ size: 4 });
    const guest = await guestJoins(group.id);
    assert.equal((await errorOf(await POST(guestPost({ op: "add_cpu", id: group.id }, guest)))).status, 403);
    assert.deepEqual(
      (await membersOf(group.id)).map((m) => m.user_id),
      [group.host.id, guest.guestId],
    );
  });

  test("the host of an Online (public) lobby can't add a CPU (400)", async () => {
    const group = await groupWith({ size: 4, visibility: "public" });
    assert.equal((await errorOf(await addCpu(group.id, group.host))).status, 400);
    assert.equal((await membersOf(group.id)).length, 1);
  });

  test("no CPU can be added once the draft has started (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active", size: 4 });
    assert.deepEqual(await errorOf(await addCpu(group.id, group.host)), {
      status: 400,
      error: "Draft has already started.",
    });
    assert.equal((await membersOf(group.id)).length, 2);
  });

  test("a full group takes no CPU (400)", async () => {
    const group = await groupWith({ others: [cpuSeat()], size: 2 });
    assert.deepEqual(await errorOf(await addCpu(group.id, group.host)), { status: 400, error: "This match is full." });
    assert.equal((await membersOf(group.id)).length, 2);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a CPU level that isn't one of the seven is refused (400) and no CPU is added", async () => {
    const group = await groupWith({ size: 4 });
    for (const difficulty of ["impossible", "easy", null, 3, ""]) {
      assert.deepEqual(
        await errorOf(await addCpu(group.id, group.host, { difficulty })),
        { status: 400, error: "Unknown CPU level." },
        JSON.stringify(difficulty),
      );
    }
    assert.equal((await membersOf(group.id)).length, 1);
    assert.equal((await groupRow(group.id)).version, 0);
  });

  test("a group id that isn't text up to 64 characters is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(await errorOf(await addCpu(id, player)), { status: 400, error: "Bad match id." }, String(id));
    }
  });

  test("a group that doesn't exist is not found (404)", async () => {
    assert.equal((await errorOf(await addCpu(randomUUID(), await newSignedInPlayer()))).status, 404);
  });
});
