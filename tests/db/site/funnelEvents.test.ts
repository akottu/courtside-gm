/**
 * Table public.funnel_events (db/schema/09-site.sql): the anonymous visitor
 * funnel. Only the server writes (/api/track) and reads (/admin/funnel).
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, hasTablePrivilege, player, server, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("site/funnelEvents", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const TRACK = "insert into public.funnel_events (vid, event, path, device) values ($1, $2, '/', 'phone')";

  async function eventsOf(vid: string) {
    const r = await db.query<{ event: string }>("select event from public.funnel_events where vid = $1", [vid]);
    return r.rows.map((e) => e.event);
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server records a visit with empty props", async () => {
    const vid = randomUUID();
    const rows = await asCaller(db, server, async (tx) => {
      await tx.query(TRACK, [vid, "visit"]);
      return (await tx.query("select event, props from public.funnel_events where vid = $1", [vid])).rows;
    });
    assert.deepEqual(rows, [{ event: "visit", props: {} }]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("signed-out visitors and signed-in players can't record or read funnel events directly", async () => {
    const vid = randomUUID();
    for (const [caller, role] of [
      [visitor, "anon"],
      [player(await newPlayer(db)), "authenticated"],
    ] as const) {
      assert.match((await failureOf(db, caller, TRACK, [vid, "shared"])) ?? "", /permission denied/, role);
      assert.match(
        (await failureOf(db, caller, "select 1 from public.funnel_events")) ?? "",
        /permission denied/,
        role,
      );
      for (const priv of ["select", "insert", "update", "delete"])
        assert.equal(await hasTablePrivilege(db, role, "funnel_events", priv), false, `${role} ${priv}`);
    }
    assert.deepEqual(await eventsOf(vid), []);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("an event without a visitor id is refused", async () => {
    assert.match((await failureOf(db, server, TRACK, [null, "visit"])) ?? "", /null value in column "vid"/);
  });

  test("an event without a name is refused", async () => {
    const vid = randomUUID();
    assert.match((await failureOf(db, server, TRACK, [vid, null])) ?? "", /null value in column "event"/);
  });
});
