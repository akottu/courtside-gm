import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { THEMES } from "@/lib/dailyThemes";
import { CATEGORIES } from "@/lib/categories";

export const runtime = "nodejs";

const MAX_ENTRIES = 8;

interface TournamentEntry {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  roster: unknown; // serialized roster
  team_rating: number;
  joined_at: string;
}

interface BracketMatch {
  round: number;
  match: number;
  player1: { user_id: string; name: string } | null;
  player2: { user_id: string; name: string } | null;
  winner_id: string | null;
  series_result: string | null;
}

/** Get today's date string in Eastern time. */
function todayEastern(): string {
  const now = new Date();
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  return `${eastern.getFullYear()}-${String(eastern.getMonth() + 1).padStart(2, "0")}-${String(eastern.getDate()).padStart(2, "0")}`;
}

/** Pick today's tournament pool based on date hash. */
function todayPool(dateStr: string): { id: string; name: string } {
  // Rotate through interesting pools
  const POOLS = [
    "modern-day", "all-stars", "hall-of-fame", "champions",
    "2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars",
    "lakers-legends", "celtics-legends", "warriors-legends", "bulls-legends",
  ];
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = ((hash << 5) - hash + dateStr.charCodeAt(i)) | 0;
  }
  const poolId = POOLS[Math.abs(hash) % POOLS.length];
  const cat = CATEGORIES.find((c) => c.id === poolId);
  const theme = THEMES.find((t) => t.id === poolId);
  const name = cat?.name ?? (theme ? `${theme.emoji} ${theme.name}` : poolId);
  return { id: poolId, name };
}

/** GET: fetch today's tournament and optionally yesterday's results. */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  const supabase = createClient(url, serviceKey);
  const today = todayEastern();
  const pool = todayPool(today);

  // Ensure today's tournament exists
  const { data: existing } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", today)
    .single();

  let tournament = existing;
  if (!tournament) {
    const { data: created } = await supabase
      .from("daily_tournaments")
      .insert({ date: today, pool_id: pool.id, pool_name: pool.name })
      .select()
      .single();
    tournament = created;
  }

  // Get yesterday's results
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];
  const { data: previous } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", yesterdayStr)
    .single();

  return NextResponse.json({
    today: tournament,
    yesterday: previous ?? null,
    pool,
  });
}

/** POST: join today's tournament with a roster. */
export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  const supabase = createClient(url, serviceKey);

  // Auth check: extract user from Bearer token
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in to enter" }, { status: 401 });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return NextResponse.json({ error: "Session expired" }, { status: 401 });
  const userId = authData.user.id;

  let body: { roster: unknown } | undefined;
  try {
    body = (await request.json()) as { roster: unknown };
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!body?.roster || !Array.isArray(body.roster)) {
    return NextResponse.json({ error: "Roster required" }, { status: 400 });
  }

  const today = todayEastern();

  // Get or create today's tournament
  let { data: tournament } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", today)
    .single();

  if (!tournament) {
    const pool = todayPool(today);
    const { data: created } = await supabase
      .from("daily_tournaments")
      .insert({ date: today, pool_id: pool.id, pool_name: pool.name })
      .select()
      .single();
    tournament = created;
  }

  if (!tournament) return NextResponse.json({ error: "Couldn't create tournament" }, { status: 500 });
  if (tournament.status !== "open") return NextResponse.json({ error: "Tournament is already full or resolved" }, { status: 400 });

  const entries = (tournament.entries as TournamentEntry[]) ?? [];

  // Check if user already entered
  if (entries.some((e) => e.user_id === userId)) {
    return NextResponse.json({ error: "You've already entered today's tournament" }, { status: 400 });
  }

  // Get user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", userId)
    .single();

  // Compute team rating from roster
  const rosterEntries = body.roster as { player: { rating: number; positions: string[] } }[];
  const avgRating = rosterEntries.length > 0
    ? rosterEntries.reduce((sum, e) => sum + (e?.player?.rating ?? 0), 0) / rosterEntries.length
    : 0;

  const newEntry: TournamentEntry = {
    user_id: userId,
    display_name: (profile?.display_name as string) ?? "GM",
    avatar_url: (profile?.avatar_url as string) ?? null,
    roster: body.roster,
    team_rating: Math.round(avgRating * 10) / 10,
    joined_at: new Date().toISOString(),
  };

  entries.push(newEntry);

  const newStatus = entries.length >= MAX_ENTRIES ? "full" : "open";

  await supabase
    .from("daily_tournaments")
    .update({ entries, status: newStatus })
    .eq("id", tournament.id);

  // If full, resolve the tournament
  if (newStatus === "full") {
    await resolveTournament(supabase, tournament.id, entries);
  }

  return NextResponse.json({ ok: true, entries: entries.length, status: newStatus });
}

/** Resolve an 8-player bracket tournament. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveTournament(supabase: any, tournamentId: string, entries: TournamentEntry[]) {
  // Seed by team rating (highest = 1 seed)
  const seeded = [...entries].sort((a, b) => b.team_rating - a.team_rating);

  // Standard 8-player bracket: 1v8, 4v5, 2v7, 3v6
  const matchups: [number, number][] = [[0, 7], [3, 4], [1, 6], [2, 5]];
  const bracket: BracketMatch[] = [];

  // Quarter finals
  const qfWinners: TournamentEntry[] = [];
  for (let i = 0; i < matchups.length; i++) {
    const [a, b] = matchups[i];
    const p1 = seeded[a];
    const p2 = seeded[b];
    const result = simulateMatchup(p1, p2);
    bracket.push({
      round: 1,
      match: i,
      player1: { user_id: p1.user_id, name: p1.display_name },
      player2: { user_id: p2.user_id, name: p2.display_name },
      winner_id: result.winner.user_id,
      series_result: result.score,
    });
    qfWinners.push(result.winner);
  }

  // Semi finals
  const sfWinners: TournamentEntry[] = [];
  for (let i = 0; i < 2; i++) {
    const p1 = qfWinners[i * 2];
    const p2 = qfWinners[i * 2 + 1];
    const result = simulateMatchup(p1, p2);
    bracket.push({
      round: 2,
      match: i,
      player1: { user_id: p1.user_id, name: p1.display_name },
      player2: { user_id: p2.user_id, name: p2.display_name },
      winner_id: result.winner.user_id,
      series_result: result.score,
    });
    sfWinners.push(result.winner);
  }

  // Finals
  const finalResult = simulateMatchup(sfWinners[0], sfWinners[1]);
  bracket.push({
    round: 3,
    match: 0,
    player1: { user_id: sfWinners[0].user_id, name: sfWinners[0].display_name },
    player2: { user_id: sfWinners[1].user_id, name: sfWinners[1].display_name },
    winner_id: finalResult.winner.user_id,
    series_result: finalResult.score,
  });

  await supabase
    .from("daily_tournaments")
    .update({
      status: "resolved",
      bracket,
      winner_id: finalResult.winner.user_id,
      winner_name: finalResult.winner.display_name,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", tournamentId);
}

function simulateMatchup(p1: TournamentEntry, p2: TournamentEntry): { winner: TournamentEntry; score: string } {
  // Simple simulation based on team rating with variance
  const str1 = p1.team_rating;
  const str2 = p2.team_rating;

  let wins1 = 0;
  let wins2 = 0;

  for (let game = 0; game < 7 && wins1 < 4 && wins2 < 4; game++) {
    const score1 = 70 + str1 * 0.7 + (Math.random() * 22 - 11);
    const score2 = 70 + str2 * 0.7 + (Math.random() * 22 - 11);
    if (score1 > score2) wins1++;
    else wins2++;
  }

  // Ensure someone wins
  if (wins1 === wins2) {
    if (Math.random() < 0.5) wins1++;
    else wins2++;
  }

  const winner = wins1 > wins2 ? p1 : p2;
  const score = wins1 > wins2 ? `${wins1}-${wins2}` : `${wins2}-${wins1}`;
  return { winner, score };
}
