/**
 * public.guest_tokens (db/schema/05-groups.sql): the secret token each guest's
 * browser sends with every request (x-guest-id + x-guest-token). Server only:
 * RLS on, no policies, no browser grants. Guest ids are public (group_members),
 * so a readable token would let anyone play as any guest.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import {
  PERMISSION_DENIED,
  browserPrivileges,
  newGroup,
  newGuestId,
  rowsAs,
  seat,
} from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/guestTokens", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const TOKEN_OF = "select token from public.guest_tokens where guest_id = $1";

  /** Starting state: a group with a seated guest and the guest's token. */
  async function groupWithGuest() {
    const g = await newGroup(db, { status: "active" });
    const guest = newGuestId();
    const token = randomUUID();
    await seat(db, g.id, guest, "Guest");
    await db.query("insert into public.guest_tokens (guest_id, token, match_id) values ($1, $2, $3)", [
      guest,
      token,
      g.id,
    ]);
    return { ...g, guest, token };
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server reads a guest's token to check who's calling", async () => {
    const g = await groupWithGuest();
    assert.deepEqual(await rowsAs(db, { as: "server" }, TOKEN_OF, [g.guest]), [{ token: g.token }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a member of the guest's group is refused reading the guest's token (permission denied)", async () => {
    const g = await groupWithGuest();
    const member = await newPlayer(db);
    await seat(db, g.id, member);
    await assert.rejects(rowsAs(db, { as: "player", userId: member }, TOKEN_OF, [g.guest]), PERMISSION_DENIED);
  });

  test("a visitor is refused reading any guest's token (permission denied)", async () => {
    const g = await groupWithGuest();
    await assert.rejects(rowsAs(db, { as: "visitor" }, TOKEN_OF, [g.guest]), PERMISSION_DENIED);
  });

  test("a visitor can't register a token for someone else's guest seat (permission denied)", async () => {
    const g = await newGroup(db, { status: "active" });
    const guest = newGuestId();
    await seat(db, g.id, guest, "Guest");
    await assert.rejects(
      asCaller(db, { as: "visitor" }, (tx) =>
        tx.query("insert into public.guest_tokens (guest_id, token, match_id) values ($1, $2, $3)", [
          guest,
          randomUUID(),
          g.id,
        ]),
      ),
      PERMISSION_DENIED,
    );
    assert.deepEqual((await db.query(TOKEN_OF, [guest])).rows, []);
  });

  test("visitors and players hold no privilege at all on guest tokens", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.guest_tokens"), []);
  });
});
