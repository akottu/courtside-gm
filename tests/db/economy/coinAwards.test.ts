/**
 * Action: an award is recorded in public.coin_awards, the coin ledger
 * (grant() in src/server/rewards.ts and the payout jobs insert with the
 * server's client before crediting the balance).
 *
 * db/schema/07-economy.sql: server only (RLS on, no policies, grants revoked).
 * The primary key (user_id, source, ref) makes each award happen once; amount
 * must be above zero.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb, type Caller } from "../../helpers/db";
import { errorCodeOf, PERMISSION_DENIED, privilegeByRole } from "../../helpers/dbTrust/profilesEconomy";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("economy/coinAwards", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  type Award = { user_id: string; source: string; ref: string; amount: number | null; day: string | null };

  const INSERT = "insert into public.coin_awards (user_id, source, ref, amount, day) values ($1, $2, $3, $4, $5)";

  /** The action: record `award` as `caller`. */
  function record(caller: Caller, a: Award) {
    return asCaller(db, caller, (tx) => tx.query(INSERT, [a.user_id, a.source, a.ref, a.amount, a.day]));
  }

  /** Starting state: an award already in the ledger (kept for the rest of the file; own ids). */
  async function recorded(a: Award): Promise<void> {
    await db.query(INSERT, [a.user_id, a.source, a.ref, a.amount, a.day]);
  }

  async function ledgerOf(userId: string) {
    const r = await db.query<{ source: string; ref: string; amount: number }>(
      "select source, ref, amount from public.coin_awards where user_id = $1 order by ref",
      [userId],
    );
    return r.rows;
  }

  const award = (user_id: string, over: Partial<Award> = {}): Award => ({
    user_id,
    source: "game",
    ref: `game-${randomUUID()}`,
    amount: 120,
    day: "2026-11-25",
    ...over,
  });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server records an award and reads it back", async () => {
    const id = await newPlayer(db);
    const a = award(id);
    const rows = await asCaller(db, { as: "server" }, async (tx) => {
      await tx.query(INSERT, [a.user_id, a.source, a.ref, a.amount, a.day]);
      return (await tx.query("select source, ref, amount, day from public.coin_awards where user_id = $1", [id])).rows;
    });
    assert.deepEqual(rows, [{ source: "game", ref: a.ref, amount: 120, day: "2026-11-25" }]);
  });

  test("the same source with a different ref is a separate award", async () => {
    const id = await newPlayer(db);
    await recorded(award(id, { source: "mission", ref: "2026-11-25/0" }));
    await recorded(award(id, { source: "mission", ref: "2026-11-25/1", amount: 50 }));
    assert.deepEqual(await ledgerOf(id), [
      { source: "mission", ref: "2026-11-25/0", amount: 120 },
      { source: "mission", ref: "2026-11-25/1", amount: 50 },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("the same award (player, source, ref) can't be recorded twice, and the first stays", async () => {
    const id = await newPlayer(db);
    const first = award(id, { amount: 120 });
    await recorded(first);
    const code = await errorCodeOf(record({ as: "server" }, { ...first, amount: 999 }));
    assert.equal(code, "23505");
    assert.deepEqual(await ledgerOf(id), [{ source: "game", ref: first.ref, amount: 120 }]);
  });

  test("visitors and players hold no privilege on coin_awards; the server holds them all", async () => {
    const result: Record<string, Record<string, boolean>> = {};
    for (const privilege of ["select", "insert", "update", "delete"]) {
      result[privilege] = await privilegeByRole(db, "table", "public.coin_awards", privilege);
    }
    const none = { anon: false, authenticated: false, service_role: true };
    assert.deepEqual(result, { select: none, insert: none, update: none, delete: none });
  });

  test("a signed-in player can't record an award for themselves", async () => {
    const id = await newPlayer(db);
    await assert.rejects(record({ as: "player", userId: id }, award(id, { amount: 5000 })), PERMISSION_DENIED);
    assert.deepEqual(await ledgerOf(id), []);
  });

  test("a signed-in player can't read their own ledger", async () => {
    const id = await newPlayer(db);
    await recorded(award(id));
    await assert.rejects(
      asCaller(db, { as: "player", userId: id }, (tx) =>
        tx.query("select * from public.coin_awards where user_id = $1", [id]),
      ),
      PERMISSION_DENIED,
    );
  });

  test("a signed-out visitor can't read or record awards", async () => {
    const id = await newPlayer(db);
    await assert.rejects(
      asCaller(db, { as: "visitor" }, (tx) => tx.query("select * from public.coin_awards")),
      PERMISSION_DENIED,
    );
    await assert.rejects(record({ as: "visitor" }, award(id)), PERMISSION_DENIED);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("an award of zero or fewer coins is refused", async () => {
    const id = await newPlayer(db);
    const codes = [
      await errorCodeOf(record({ as: "server" }, award(id, { amount: 0 }))),
      await errorCodeOf(record({ as: "server" }, award(id, { amount: -50 }))),
    ];
    assert.deepEqual(codes, ["23514", "23514"]);
  });

  test("an award with no amount or no day is refused", async () => {
    const id = await newPlayer(db);
    const codes = [
      await errorCodeOf(record({ as: "server" }, award(id, { amount: null }))),
      await errorCodeOf(record({ as: "server" }, award(id, { day: null }))),
    ];
    assert.deepEqual(codes, ["23502", "23502"]);
  });

  test("an award for an account with no profile is refused", async () => {
    const code = await errorCodeOf(record({ as: "server" }, award(randomUUID())));
    assert.equal(code, "23503");
  });
});
