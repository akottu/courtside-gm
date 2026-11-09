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
  roster: unknown;
  team_rating: number;
  joined_at: string;
  is_cpu?: boolean;
}

/** Get the current ISO week string like "2026-W46". */
function currentWeek(): string {
  const now = new Date();
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const jan1 = new Date(eastern.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((eastern.getTime() - jan1.getTime()) / 86400000) + 1;
  const weekNum = Math.ceil((dayOfYear + jan1.getDay()) / 7);
  return `${eastern.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

/** Pick this week's tournament pool based on week hash. */
function weekPool(week: string): { id: string; name: string } {
  const POOLS = [
    "modern-day", "all-stars", "hall-of-fame", "champions",
    "2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars",
    "lakers-legends", "celtics-legends", "warriors-legends", "bulls-legends",
  ];
  let hash = 0;
  for (let i = 0; i < week.length; i++) {
    hash = ((hash << 5) - hash + week.charCodeAt(i)) | 0;
  }
  const poolId = POOLS[Math.abs(hash) % POOLS.length];
  const cat = CATEGORIES.find((c) => c.id === poolId);
  const theme = THEMES.find((t) => t.id === poolId);
  const name = cat?.name ?? (theme ? theme.name : poolId);
  return { id: poolId, name };
}

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

/** GET: fetch this week's tournament + last week's results. */
export async function GET() {
  const supabase = serviceClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  const week = currentWeek();
  const pool = weekPool(week);

  // Ensure this week's tournament exists
  let { data: tournament } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", week)
    .single();

  if (!tournament) {
    const { data: created } = await supabase
      .from("daily_tournaments")
      .insert({ date: week, pool_id: pool.id, pool_name: pool.name })
      .select()
      .single();
    tournament = created;
  }

  // Get last week's results
  const weekNum = parseInt(week.split("W")[1]);
  const lastWeek = week.replace(`W${String(weekNum).padStart(2, "0")}`, `W${String(weekNum - 1).padStart(2, "0")}`);
  const { data: previous } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", lastWeek)
    .single();

  return NextResponse.json({
    tournament,
    previous: previous ?? null,
    pool,
    week,
  });
}

/** POST: enter this week's tournament with a roster from a finished game. */
export async function POST(request: Request) {
  const supabase = serviceClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  // Auth
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in to enter" }, { status: 401 });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return NextResponse.json({ error: "Session expired" }, { status: 401 });
  const userId = authData.user.id;

  let body: { roster: unknown; teamRating: number } | undefined;
  try {
    body = (await request.json()) as { roster: unknown; teamRating: number };
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!body?.roster) {
    return NextResponse.json({ error: "Roster required" }, { status: 400 });
  }

  const week = currentWeek();

  // Get or create this week's tournament
  let { data: tournament } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", week)
    .single();

  if (!tournament) {
    const pool = weekPool(week);
    const { data: created } = await supabase
      .from("daily_tournaments")
      .insert({ date: week, pool_id: pool.id, pool_name: pool.name })
      .select()
      .single();
    tournament = created;
  }

  if (!tournament) return NextResponse.json({ error: "Tournament error" }, { status: 500 });
  if (tournament.status !== "open") return NextResponse.json({ error: "Tournament is full or already resolved" }, { status: 400 });

  const entries = (tournament.entries as TournamentEntry[]) ?? [];

  // Check if already entered — allow re-entry with better team
  const existingIdx = entries.findIndex((e) => e.user_id === userId);
  if (existingIdx >= 0) {
    // Replace only if new team is better
    const existing = entries[existingIdx];
    if (body.teamRating <= existing.team_rating) {
      return NextResponse.json({ ok: true, message: "Kept your better team", entries: entries.length, status: tournament.status });
    }
    entries.splice(existingIdx, 1);
  }

  // Get user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", userId)
    .single();

  const newEntry: TournamentEntry = {
    user_id: userId,
    display_name: (profile?.display_name as string) ?? "GM",
    avatar_url: (profile?.avatar_url as string) ?? null,
    roster: body.roster,
    team_rating: Math.round((body.teamRating ?? 0) * 10) / 10,
    joined_at: new Date().toISOString(),
  };

  entries.push(newEntry);
  const newStatus = entries.length >= MAX_ENTRIES ? "full" : "open";

  await supabase
    .from("daily_tournaments")
    .update({ entries, status: newStatus })
    .eq("id", tournament.id);

  // Auto-resolve if full
  if (newStatus === "full") {
    await resolveTournament(supabase, tournament.id, entries);
  }

  return NextResponse.json({ ok: true, entries: entries.length, status: newStatus });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveTournament(supabase: any, tournamentId: string, entries: TournamentEntry[]) {
  const seeded = [...entries].sort((a, b) => b.team_rating - a.team_rating);

  // 1v8, 4v5, 2v7, 3v6
  const matchups: [number, number][] = [[0, 7], [3, 4], [1, 6], [2, 5]];
  const bracket: { round: number; match: number; p1: string; p2: string; winner: string; score: string }[] = [];

  const qfWinners: TournamentEntry[] = [];
  for (let i = 0; i < matchups.length; i++) {
    const [a, b] = matchups[i];
    const result = sim(seeded[a], seeded[b]);
    bracket.push({ round: 1, match: i, p1: seeded[a].display_name, p2: seeded[b].display_name, winner: result.winner.display_name, score: result.score });
    qfWinners.push(result.winner);
  }

  const sfWinners: TournamentEntry[] = [];
  for (let i = 0; i < 2; i++) {
    const result = sim(qfWinners[i * 2], qfWinners[i * 2 + 1]);
    bracket.push({ round: 2, match: i, p1: qfWinners[i * 2].display_name, p2: qfWinners[i * 2 + 1].display_name, winner: result.winner.display_name, score: result.score });
    sfWinners.push(result.winner);
  }

  const finalResult = sim(sfWinners[0], sfWinners[1]);
  bracket.push({ round: 3, match: 0, p1: sfWinners[0].display_name, p2: sfWinners[1].display_name, winner: finalResult.winner.display_name, score: finalResult.score });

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

function sim(p1: TournamentEntry, p2: TournamentEntry): { winner: TournamentEntry; score: string } {
  let w1 = 0, w2 = 0;
  for (let g = 0; g < 7 && w1 < 4 && w2 < 4; g++) {
    const s1 = 70 + p1.team_rating * 0.7 + (Math.random() * 22 - 11);
    const s2 = 70 + p2.team_rating * 0.7 + (Math.random() * 22 - 11);
    if (s1 > s2) w1++; else w2++;
  }
  if (w1 === w2) { if (Math.random() < 0.5) w1++; else w2++; }
  const winner = w1 > w2 ? p1 : p2;
  return { winner, score: w1 > w2 ? `${w1}-${w2}` : `${w2}-${w1}` };
}
