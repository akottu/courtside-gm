/**
 * The project's database rules (CLAUDE.md "Rules that matter most", db/CLAUDE.md),
 * checked on the database built from db/schema/ by reading its catalog:
 *  - every table in public has row-level security enabled;
 *  - every view in public is either run as the caller (security_invoker) or
 *    closed to visitors and players (a view runs as its owner and skips RLS);
 *  - every SECURITY DEFINER function pins its search_path;
 *  - no SECURITY DEFINER function can be run by PUBLIC, and visitors (anon) and
 *    players (authenticated) can run exactly the ones allow-listed below.
 * A new table without RLS, or a new definer function without a pinned path or
 * with a stray grant, fails here. This reads the built database, not the .sql text.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { schemaDb } from "../../helpers/db";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("schema/securityRules", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  /**
   * Definer functions signed-out visitors may run, each with the reason from its
   * schema comment. Signed-in players may run these too (see PLAYER_ONLY).
   */
  const VISITORS_MAY_RUN: Record<string, string> = {
    "get_beat_number_board(text,integer)": "03-ratings: Power Golf, each player's try at the day's puzzle",
    "get_rescue_job_board(text,integer)": "03-ratings: Rescue Job, each player's try at the day's rescue",
    "get_higher_lower_board(text,integer)": "03-ratings: Higher or Lower, each player's run at the day's run",
    "get_perfect_team_board(text,integer)": "03-ratings: Perfect Team, each player's first try at the day's puzzle",
    "find_by_code(text)": "05-groups: a join code → the waiting group or head-to-head match it belongs to",
    "get_challenge_leaderboard(text,integer)": "02-games: weekly challenge, each player's best run of the week",
    "get_leaderboard(integer,integer)": "02-games: classic leaderboard, net wins against the CPU",
    "get_mode_week_leaderboard(text,integer)": "02-games: Mode of the Week, each player's ranked try",
    "get_mode_week_day_leaderboard(text,integer)": "02-games: the Weekly Mode, each player's ranked try that day",
    "get_profile_by_username(text)": "01-profiles: public profile pages (/u/<username>)",
    "is_group_member(uuid)": "05-groups: the group policies call it (answers for the caller)",
    "is_group_team_member(uuid,smallint)": "05-groups: Tag Team's team chat policies call it (answers for the caller)",
    "is_group_teammate(uuid,text)":
      "05-groups: the round-bid policy calls it so Tag Team teammates see each other's bids (answers for the caller)",
    "peek_group(uuid)": "05-groups: a waiting group and its members, for the join screen",
    "peek_match(uuid)": "04-matches: a waiting match, for the join screen",
  };

  /** Definer functions only signed-in players may run, with the reason from the schema comment. */
  const PLAYER_ONLY: Record<string, string> = {
    "send_friend_request(uuid)": "06-social: friendships change only through these functions, which check the caller",
    "accept_friend_request(uuid)": "06-social: friendships change only through these functions, which check the caller",
    "decline_friend_request(uuid)":
      "06-social: friendships change only through these functions, which check the caller",
    "remove_friend(uuid)": "06-social: friendships change only through these functions, which check the caller",
    "get_friends(uuid)": "06-social: the signed-in player's friends and requests",
    "get_my_profile()": "01-profiles: the signed-in player's own whole row",
    "get_my_puzzle_day(text)": "03-ratings: the caller's own results at a day's puzzles (done today on every device)",
    "start_puzzle(text)":
      "03-ratings: the caller opened today's puzzle (first opening kept, for the day boards' times)",
  };

  type DefinerFn = { sig: string; config: string[] | null; anon: boolean; authenticated: boolean; public: boolean };

  async function definerFunctions(): Promise<DefinerFn[]> {
    const r = await db.query<DefinerFn>(
      `select p.oid::regprocedure::text as sig, p.proconfig as config,
            has_function_privilege('anon', p.oid, 'execute') as anon,
            has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
            coalesce(exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                             where a.grantee = 0 and a.privilege_type = 'EXECUTE'), false) as public
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
     order by 1`,
    );
    return r.rows;
  }

  test("every table in public has row-level security enabled", async () => {
    const r = await db.query<{ name: string; rls: boolean }>(
      `select c.relname as name, c.relrowsecurity as rls
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p')`,
    );
    // The check must see the schema's tables, or an empty list would pass.
    const names = r.rows.map((t) => t.name);
    for (const known of ["profiles", "friendships", "poll_votes", "one_time_updates"]) assert.ok(names.includes(known));
    assert.deepEqual(
      r.rows.filter((t) => !t.rls).map((t) => t.name),
      [],
      "tables without row-level security",
    );
  });

  test("every view in public runs as the caller or is closed to visitors and players", async () => {
    const r = await db.query<{ name: string; invoker: boolean; anon: boolean; authenticated: boolean }>(
      `select c.relname as name,
            coalesce('security_invoker=true' = any(c.reloptions), false) or
              coalesce('security_invoker=on' = any(c.reloptions), false) as invoker,
            has_table_privilege('anon', c.oid, 'select') as anon,
            has_table_privilege('authenticated', c.oid, 'select') as authenticated
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('v', 'm')`,
    );
    assert.ok(
      r.rows.some((v) => v.name === "notifiable_users"),
      "the check sees the schema's views",
    );
    assert.deepEqual(
      r.rows.filter((v) => !v.invoker && (v.anon || v.authenticated)).map((v) => v.name),
      [],
      "views that skip row-level security and are readable by visitors or players",
    );
  });

  test("every SECURITY DEFINER function in public pins its search_path", async () => {
    const fns = await definerFunctions();
    assert.ok(
      fns.some((f) => f.sig === "send_friend_request(uuid)"),
      "the check sees the schema's functions",
    );
    assert.deepEqual(
      fns.filter((f) => !(f.config ?? []).some((c) => c.startsWith("search_path="))).map((f) => f.sig),
      [],
      "definer functions without a pinned search_path",
    );
  });

  test("no SECURITY DEFINER function can be run by PUBLIC", async () => {
    const fns = await definerFunctions();
    assert.ok(fns.length > 0);
    assert.deepEqual(
      fns.filter((f) => f.public).map((f) => f.sig),
      [],
      "definer functions still executable by PUBLIC",
    );
  });

  test("signed-out visitors can run exactly the allow-listed SECURITY DEFINER functions", async () => {
    const fns = await definerFunctions();
    assert.deepEqual(
      fns
        .filter((f) => f.anon)
        .map((f) => f.sig)
        .sort(),
      Object.keys(VISITORS_MAY_RUN).sort(),
    );
  });

  test("signed-in players can run exactly the allow-listed SECURITY DEFINER functions", async () => {
    const fns = await definerFunctions();
    assert.deepEqual(
      fns
        .filter((f) => f.authenticated)
        .map((f) => f.sig)
        .sort(),
      [...Object.keys(VISITORS_MAY_RUN), ...Object.keys(PLAYER_ONLY)].sort(),
    );
  });
});
