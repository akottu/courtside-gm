import { NextResponse } from "next/server";
import { loadFranchiseTable } from "@/data/homeLoaders";
import { authedUser, HttpError } from "@/server/apiServer";
import { daysInMonth, dayOfMonth, franchiseMonth, monthEnd, monthName } from "@/domain/modes/franchise";
import {
  boardView,
  claimLot,
  finishLastMonthIfNeeded,
  lastResult,
  league,
  myFranchise,
  showUp,
  tidyBoard,
} from "@/server/franchiseServer";
import { getAdminClient } from "@/server/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Franchise of the Month (src/domain/modes/franchise.ts).
 *   GET                       the board, the league and last month's result
 *   POST { action: "view" }   the same, plus your team (opening it counts as showing up today)
 *   POST { action: "claim", lotId }
 */
async function overview(db: NonNullable<ReturnType<typeof getAdminClient>>) {
  const now = new Date();
  const month = franchiseMonth(now);
  await finishLastMonthIfNeeded(db, now);
  const [lots, table, last] = await Promise.all([tidyBoard(db, month), league(db, month), lastResult(db, now)]);
  return {
    month,
    monthName: monthName(month),
    day: dayOfMonth(now) + 1,
    days: daysInMonth(month),
    endsAt: monthEnd(month).toISOString(),
    board: boardView(lots),
    league: table,
    last,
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
    // The home card's power rankings: every team's score (facilities included),
    // cached at the edge for a minute so visitors don't each work it out.
    if (new URL(request.url).searchParams.get("view") === "table") {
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
      return NextResponse.json({ claimed, me: await myFranchise(db, team), ...(await overview(db)) });
    }
    if (body?.action === "view") {
      const team = await showUp(db, user.id);
      return NextResponse.json({ me: await myFranchise(db, team), ...(await overview(db)) });
    }
    throw new HttpError(400, "Bad request.");
  } catch (err) {
    return fail(err);
  }
}
