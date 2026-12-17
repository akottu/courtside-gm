import { NextResponse } from "next/server";
import { loadFranchiseTable } from "@/data/homeLoaders";
import { authedUser, HttpError } from "@/server/apiServer";
import { daysInMonth, dayOfMonth, franchiseMonth, monthEnd, monthName } from "@/domain/modes/franchise";
import {
  boardView,
  claimLot,
  finishLastMonthIfNeeded,
  finishedMonths,
  league,
  monthResult,
  myFranchise,
  markCentury,
  showUp,
  tidyBoard,
} from "@/server/franchiseServer";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Franchise of the Month (src/domain/modes/franchise.ts).
 *   GET                       the board, the league and the months already finished
 *   GET ?view=results&month=YYYY-MM   a finished month: final standings with rosters, the playoffs, the champion
 *   POST { action: "view" }   the same, plus your team (opening it counts as showing up today)
 *   POST { action: "claim", lotId }
 */
/** The board with you in Triple Digits when you've just joined it (the league was read before you did). */
function joined<B extends { league: { userId: string; century: boolean }[] }>(
  board: B,
  userId: string,
  century: unknown,
): B {
  if (!century) return board;
  return { ...board, league: board.league.map((t) => (t.userId === userId ? { ...t, century: true } : t)) };
}

async function overview(db: NonNullable<ReturnType<typeof getAdminClient>>) {
  const now = new Date();
  const month = franchiseMonth(now);
  await finishLastMonthIfNeeded(db, now);
  const [lots, table, months] = await Promise.all([tidyBoard(db, month), league(db, month), finishedMonths(db)]);
  return {
    month,
    monthName: monthName(month),
    day: dayOfMonth(now) + 1,
    days: daysInMonth(month),
    endsAt: monthEnd(month).toISOString(),
    board: boardView(lots),
    league: table,
    months,
  };
}

function fail(err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error("[franchise] unexpected error:", err);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

export async function GET(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const params = new URL(request.url).searchParams;
    // A finished month never changes, so the edge can keep it for a day.
    if (params.get("view") === "results") {
      const month = params.get("month") ?? "";
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError(400, "Bad month.");
      const result = await monthResult(db, month);
      if (!result) throw new HttpError(404, "That month hasn't finished.");
      return NextResponse.json(
        { result },
        { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
      );
    }
    // The home card's power rankings: every team's score (facilities included),
    // cached at the edge for a minute so visitors don't each work it out.
    if (params.get("view") === "table") {
      const table = await loadFranchiseTable(db);
      return NextResponse.json(
        { table },
        { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
      );
    }
    return NextResponse.json(await overview(db));
  } catch (err) {
    return fail(err);
  }
}

export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as { action?: unknown; lotId?: unknown } | null;
    if (body?.action === "claim") {
      if (typeof body.lotId !== "string") throw new HttpError(400, "Bad request.");
      const claimed = await claimLot(db, user.id, body.lotId);
      const team = await showUp(db, user.id);
      // Your team and the board at once (the page waits on both).
      const [me, board] = await Promise.all([myFranchise(db, team), overview(db)]);
      // Reaching 100 power for the first time this month: Triple Digits (the page celebrates).
      const century = await markCentury(db, user.id, me.score);
      return NextResponse.json({ claimed, me, century, ...joined(board, user.id, century) });
    }
    if (body?.action === "view") {
      const team = await showUp(db, user.id);
      const [me, board] = await Promise.all([myFranchise(db, team), overview(db)]);
      // Unspent money builds facilities, so a team can reach 100 between claims: checked on each visit too.
      const century = await markCentury(db, user.id, me.score);
      return NextResponse.json({ me, century, ...joined(board, user.id, century) });
    }
    throw new HttpError(400, "Bad request.");
  } catch (err) {
    return fail(err);
  }
}
