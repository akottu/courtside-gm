/**
 * Tag Team's team chat (public.chat_messages.team and
 * public.is_group_team_member, db/schema/05-groups.sql and 06-social.sql): a
 * message to a team is read only by that team's GMs and sent only by them;
 * the group's own chat (no team) stays open to everyone as before.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, newGroup, player, selectAs, server, visitor } from "../../helpers/dbTrust/socialSite";

describe("social/teamChat", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const SEND =
    "insert into public.chat_messages (group_id, user_id, display_name, body, team) values ($1, $2, 'GM', $3, $4)";

  /** A Tag Team group: the host and a teammate on team 0, a rival on team 1. */
  async function tagGroup() {
    const [host, mate, rival] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    const group = await newGroup(db, host);
    await db.query("update public.group_matches set mode = 'tag-team' where id = $1", [group]);
    await db.query("update public.group_members set team = 0 where match_id = $1", [group]);
    for (const [id, team] of [
      [mate, 0],
      [rival, 1],
    ] as const)
      await db.query("insert into public.group_members (match_id, user_id, name, team) values ($1, $2, 'GM', $3)", [
        group,
        id,
        team,
      ]);
    return { host, mate, rival, group };
  }

  const bodies = (rows: { body: string }[]) => rows.map((r) => r.body).sort();
  const read = (who: Parameters<typeof selectAs>[1], group: string) =>
    selectAs<{ body: string }>(db, who, "select body from public.chat_messages where group_id = $1", [group]);

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("teammates read their team's messages; the other team and visitors see only the group's chat", async () => {
    const { host, mate, rival, group } = await tagGroup();
    await db.query(SEND, [group, host, "go for Jokic", 0]);
    await db.query(SEND, [group, rival, "we take the guards", 1]);
    await db.query(SEND, [group, host, "good luck all", null]);
    assert.deepEqual(bodies(await read(player(mate), group)), ["go for Jokic", "good luck all"]);
    assert.deepEqual(bodies(await read(player(rival), group)), ["good luck all", "we take the guards"]);
    assert.deepEqual(bodies(await read(visitor, group)), ["good luck all"]);
  });

  test("a GM sends to their own team's chat", async () => {
    const { mate, group } = await tagGroup();
    assert.equal(await failureOf(db, player(mate), SEND, [group, mate, "I've got $20", 0]), null);
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("a GM can't send to the other team's chat", async () => {
    const { rival, group } = await tagGroup();
    assert.match((await failureOf(db, player(rival), SEND, [group, rival, "spying", 0])) ?? "", /row-level security/);
  });

  test("is_group_team_member says whether the caller is on that team, and nothing for a visitor", async () => {
    const { mate, group } = await tagGroup();
    const on = (who: Parameters<typeof selectAs>[1], team: number) =>
      selectAs<{ on: boolean }>(db, who, "select public.is_group_team_member($1, $2::smallint) as on", [group, team]);
    assert.deepEqual(await on(player(mate), 0), [{ on: true }]);
    assert.deepEqual(await on(player(mate), 1), [{ on: false }]);
    assert.deepEqual(await on(visitor, 0), [{ on: false }]);
  });

  // ── Invalid ───────────────────────────────────────────────────────────────────

  test("a team other than 0 or 1, for a message or a GM, is refused", async () => {
    const { host, group } = await tagGroup();
    assert.match((await failureOf(db, server, SEND, [group, host, "x", 2])) ?? "", /chat_team_valid/);
    assert.match(
      (await failureOf(db, server, "update public.group_members set team = 3 where match_id = $1", [group])) ?? "",
      /group_members_team_valid/,
    );
  });
});
