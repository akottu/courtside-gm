/**
 * Action: in a Tag Team lobby, a GM moves to the other team (POST /api/group,
 * { op: "team", id, team, userId? }); the host can move a CPU seat. Also how
 * joining and adding a CPU pick a team (asked for, or the smaller one), and
 * that a lobby with an empty team can't start. Runs against the local
 * Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_POOL } from "@/domain/types";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, membersOf } from "../../helpers/groupApi";
import { openModes } from "../../helpers/modes";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const group = (body: Record<string, unknown>, player: TestPlayer | null) => POST(post("/api/group", body, player));

/** A waiting Tag Team lobby for four, its host seated on team 1. */
async function lobby() {
  const host = await newSignedInPlayer();
  await openModes(host.id, "tag-team");
  const res = await group({ op: "create", mode: "tag-team", category: DEFAULT_POOL, size: 4, format: "rounds" }, host);
  const { id } = (await res.json()) as { id: string };
  return { host, id };
}
const teamsOf = async (id: string) => (await membersOf(id)).map((m) => m.team);

describe("team", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("joiners fill the smaller team, and a GM moves themselves to the other team", async () => {
    const { host, id } = await lobby();
    const guest = await newSignedInPlayer();
    assert.equal((await group({ op: "join", id }, guest)).status, 200);
    assert.deepEqual(await teamsOf(id), [0, 1]);
    assert.equal((await group({ op: "team", id, team: 0 }, guest)).status, 200);
    assert.deepEqual(await teamsOf(id), [0, 0]);
    assert.equal((await groupRow(id)).status, "waiting");
    void host;
  });

  test("the host adds a CPU to a team and can move it", async () => {
    const { host, id } = await lobby();
    assert.equal((await group({ op: "add_cpu", id, team: 0 }, host)).status, 200);
    const cpu = (await membersOf(id)).find((m) => m.cpu)!;
    assert.equal(cpu.team, 0);
    assert.equal((await group({ op: "team", id, team: 1, userId: cpu.user_id }, host)).status, 200);
    assert.deepEqual(await teamsOf(id), [0, 1]);
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a lobby with an empty team can't start (400)", async () => {
    const { host, id } = await lobby();
    await group({ op: "add_cpu", id, team: 0 }, host);
    assert.deepEqual(await errorOf(await group({ op: "start", id }, host)), {
      status: 400,
      error: "Each team needs at least one GM.",
    });
    assert.equal((await groupRow(id)).status, "waiting");
  });

  test("a GM can't move someone else, and nobody moves once the draft is on", async () => {
    const { host, id } = await lobby();
    const guest = await newSignedInPlayer();
    await group({ op: "join", id }, guest);
    assert.equal((await errorOf(await group({ op: "team", id, team: 0, userId: host.id }, guest))).status, 403);
    await group({ op: "start", id }, host);
    assert.deepEqual(await errorOf(await group({ op: "team", id, team: 1 }, host)), {
      status: 400,
      error: "Teams are set once the draft starts.",
    });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a team that isn't 0 or 1 is refused (400), and so is a team in a game that has none", async () => {
    const { host, id } = await lobby();
    for (const team of [2, -1, "1", null, 0.5]) {
      assert.deepEqual(
        await errorOf(await group({ op: "team", id, team }, host)),
        { status: 400, error: "Pick team 1 or team 2." },
        String(team),
      );
    }
    const other = await newSignedInPlayer();
    await openModes(other.id, "sealed-list");
    const res = await group({ op: "create", mode: "sealed-list", category: DEFAULT_POOL, size: 4 }, other);
    const sealed = ((await res.json()) as { id: string }).id;
    assert.deepEqual(await errorOf(await group({ op: "team", id: sealed, team: 1 }, other)), {
      status: 400,
      error: "Only Tag Team has teams.",
    });
  });
});
