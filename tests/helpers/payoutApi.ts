/**
 * Shared setup for the bot-tick payout tests (tests/api/bots/tick*Pay*.test.ts):
 * a pass of GET|POST /api/bots/tick (with the cron secret) that pays real coins to the test's own
 * players, against the local Supabase stack.
 *
 * A pass acts on everyone and other API files run at the same time, so a
 * pass here (passAt):
 *  - runs with the clock (Date only) frozen far in the future;
 *  - sees only the test's players in the tables a payout reads (profiles,
 *    ratings, games, the coin ledger) and no matches, group games or one-time
 *    updates (withView scopes them);
 *  - holds every write except the coin ledger and award_coins_server, which
 *    reach the database (the week's features are answered as saved, not stored): what was paid is the stored ending state checked
 *    (and get_challenge_leaderboard, a read that's called with a POST).
 * The Weekly Challenge's standings come from a database function the scope
 * can't reach, so those tests play a week far off and remove their games.
 *
 * Call viewStack() at the top of the file (after useLocalStack()), and import
 * the route in `before`.
 */
import { randomUUID } from "node:crypto";
import { useLocalStack } from "./localSupabase";
import { withView } from "./adminCronApi";
import { atTime } from "./economyApi";
import { withCronSecret } from "./guardsApi";

/** The cron secret the tick runs with in these tests (the route needs one). */
const TICK_SECRET = "tick-pay-test-secret";

const db = () => useLocalStack().admin;

function check<T>(result: { data: T; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

export type TickRoute = (request: Request) => Promise<Response>;

export interface Pass {
  /** The pass's log. */
  log: string[];
  /** Coins credited by award_coins_server in the pass, by user id. */
  credited: Map<string, number>;
}

/**
 * One pass of the bot tick at `at`, through `route` (GET or POST), seeing only
 * `users`' profiles, ratings, games and ledger rows (or, with `games`, only
 * those games: an AI GM's account is shared with other files, its other games
 * aren't the test's).
 */
export async function passAt(
  route: TickRoute,
  at: Date,
  users: string[],
  { schedule = false, games }: { schedule?: boolean; games?: string[] } = {},
): Promise<Pass> {
  const nothing = [randomUUID()];
  const { result, passed } = await withView(
    {
      holdWrites: true,
      // The week's features are saved before they're paid: answered as saved, so the pass pays from what it built.
      answerInserts: ["weekly_features"],
      // get_challenge_leaderboard only reads, but every database function is called with a POST.
      passWrites: ["coin_awards", "rpc/award_coins_server", "rpc/get_challenge_leaderboard"],
      scope: {
        profiles: ["id", users],
        ratings: ["user_id", users],
        games: games ? ["id", games] : ["user_id", users],
        coin_awards: ["user_id", users],
        matches: ["id", nothing],
        group_matches: ["id", nothing],
        group_members: ["match_id", nothing],
        one_time_updates: ["id", nothing],
      },
    },
    () =>
      atTime(at, () =>
        withCronSecret(TICK_SECRET, () =>
          route(
            new Request(`http://localhost/api/bots/tick${schedule ? "?schedule=1" : ""}`, {
              headers: { authorization: `Bearer ${TICK_SECRET}` },
            }),
          ),
        ),
      ),
  );
  if (result.status !== 200) throw new Error(`tick answered ${result.status}: ${await result.text()}`);
  const body = (await result.json()) as { ok: boolean; log?: string[]; skipped?: string };
  if (!body.log) throw new Error(`the pass was skipped: ${JSON.stringify(body)}`);
  const credited = new Map<string, number>();
  for (const w of passed.filter((p) => p.table === "rpc/award_coins_server")) {
    const { uid, amount } = w.body as { uid: string; amount: number };
    credited.set(uid, (credited.get(uid) ?? 0) + amount);
  }
  return { log: body.log, credited };
}

/** Ending state: the players' coin balances, in order. */
export async function coinsOf(ids: string[]): Promise<number[]> {
  const rows = check(await db().from("profiles").select("id, coins").in("id", ids), "coins") as {
    id: string;
    coins: number;
  }[];
  return ids.map((id) => rows.find((r) => r.id === id)?.coins ?? NaN);
}

export interface LedgerRow {
  user_id: string;
  source: string;
  ref: string;
  amount: number;
}

/**
 * Ending state: the players' coin_awards rows from `source`, as [user index,
 * ref, amount], sorted. `year`: only rows for days in that year (an AI GM's
 * ledger also holds other files' rows).
 */
export async function paidFrom(ids: string[], source: string, year?: number): Promise<[number, string, number][]> {
  const rows = (await ledgerOf(ids, year)).filter((r) => r.source === source);
  return rows
    .map((r): [number, string, number] => [ids.indexOf(r.user_id), r.ref, r.amount])
    .sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
}

/** Ending state: every coin_awards row of the players (`year`: only for days in that year), sorted. */
export async function ledgerOf(ids: string[], year?: number): Promise<LedgerRow[]> {
  let query = db().from("coin_awards").select("user_id, source, ref, amount").in("user_id", ids);
  if (year !== undefined) query = query.like("day", `${year}-%`);
  const rows = check(await query, "coin_awards") as LedgerRow[];
  return rows.sort(
    (a, b) => a.user_id.localeCompare(b.user_id) || a.source.localeCompare(b.source) || a.ref.localeCompare(b.ref),
  );
}

/** The sum of the players' ledger rows. */
export const ledgerTotal = (rows: LedgerRow[]) => rows.reduce((s, r) => s + r.amount, 0);
