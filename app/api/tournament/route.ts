import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getPool } from "@/lib/pools";
import { THEMES } from "@/lib/dailyThemes";
import { CATEGORIES } from "@/lib/categories";
import type { Player } from "@/lib/types";

export const runtime = "nodejs";

const MAX_ENTRIES = 8;
const BUDGET = 25;
const ROSTER_SIZE = 5;

// Realistic-sounding names for CPU fill-ins
const CPU_NAMES = [
  "Jordan M.", "Marcus T.", "Chris W.", "Darius J.",
  "Malik R.", "Tyler B.", "Brandon K.", "Jaylen H.",
  "Devon P.", "Andre S.", "Isaiah C.", "Nate L.",
  "Cameron D.", "Xavier G.", "Khalil F.", "Ryan A.",
];

interface SealedBid {
  playerId: number;
  amount: number;
}

interface TournamentEntry {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  roster: { id: number; name: string; rating: number; position: string }[];
  team_rating: number;
  joined_at: string;
  is_cpu?: boolean;
}

/** Current week string in Eastern time. */
function currentWeek(): string {
  const now = new Date();
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const jan1 = new Date(eastern.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((eastern.getTime() - jan1.getTime()) / 86400000) + 1;
  const weekNum = Math.ceil((dayOfYear + jan1.getDay()) / 7);
  return `${eastern.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

/** Pick this week's pool. */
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

/** Generate a CPU sealed list for a pool. CPU bids ~proportional to rating. */
function cpuSealedList(players: Player[]): SealedBid[] {
  // Budget allocation: proportional to rating with some noise
  const totalRating = players.reduce((s, p) => s + p.rating, 0);
  const bids: SealedBid[] = [];
  let spent = 0;

  // Sort by rating desc, bid on top players
  const sorted = [...players].sort((a, b) => b.rating - a.rating);
  for (const p of sorted) {
    if (spent >= BUDGET) {
      bids.push({ playerId: p.id, amount: 0 });
      continue;
    }
    // CPU bids proportionally with noise
    const base = (p.rating / totalRating) * BUDGET * 2;
    const noise = (Math.random() - 0.5) * 3;
    const bid = Math.max(0, Math.min(BUDGET - spent, Math.round(base + noise)));
    bids.push({ playerId: p.id, amount: bid });
    spent += bid;
  }
  return bids;
}

/** Resolve sealed list: user bids vs CPU bids → 5-man roster.
 *  Users can overbid (total > $25). Wins resolve highest-bid-first,
 *  and once $25 is spent, remaining wins are dropped. */
function resolveSealedList(players: Player[], userBids: SealedBid[], cpuBids: SealedBid[]): { id: number; name: string; rating: number; position: string }[] {
  const cpuMap = new Map(cpuBids.map((b) => [b.playerId, b.amount]));

  // Determine which players the user outbid the CPU on, sorted by bid desc
  const wonBids: { player: Player; cost: number }[] = [];

  // Sort user bids highest first — resolve in that order
  const sortedBids = [...userBids].filter((b) => b.amount > 0).sort((a, b) => b.amount - a.amount);

  for (const bid of sortedBids) {
    const player = players.find((p) => p.id === bid.playerId);
    if (!player) continue;
    const cpuBid = cpuMap.get(bid.playerId) ?? 0;
    if (bid.amount > cpuBid || (bid.amount === cpuBid && Math.random() < 0.5)) {
      wonBids.push({ player, cost: bid.amount });
    }
  }

  // Also pick up $0 bids where CPU also bid $0 (coin flip)
  for (const player of players) {
    const userBid = userBids.find((b) => b.playerId === player.id)?.amount ?? 0;
    const cpuBid = cpuMap.get(player.id) ?? 0;
    if (userBid === 0 && cpuBid === 0 && Math.random() < 0.5 && !wonBids.some((w) => w.player.id === player.id)) {
      wonBids.push({ player, cost: 0 });
    }
  }

  // Apply budget: take wins in order until $25 is spent
  let spent = 0;
  const affordableWins: Player[] = [];
  for (const { player, cost } of wonBids) {
    if (spent + cost > BUDGET && cost > 0) continue; // Drop — over budget
    spent += cost;
    affordableWins.push(player);
  }

  // Pick best 5 by rating, respecting position slots
  const roster: { id: number; name: string; rating: number; position: string }[] = [];
  const filled = new Set<string>();
  const positions = ["PG", "SG", "SF", "PF", "C"];

  affordableWins.sort((a, b) => b.rating - a.rating);

  for (const p of affordableWins) {
    if (roster.length >= ROSTER_SIZE) break;
    const pos = p.positions.find((pos) => !filled.has(pos));
    if (pos) {
      roster.push({ id: p.id, name: p.name, rating: p.rating, position: pos });
      filled.add(pos);
    }
  }

  for (const p of affordableWins) {
    if (roster.length >= ROSTER_SIZE) break;
    if (roster.some((r) => r.id === p.id)) continue;
    const openPos = positions.find((pos) => !filled.has(pos));
    if (openPos) {
      roster.push({ id: p.id, name: p.name, rating: p.rating, position: openPos });
      filled.add(openPos);
    }
  }

  return roster;
}

/** Generate a CPU tournament entry. */
function cpuEntry(pool: Player[], nameIndex: number): TournamentEntry {
  // CPU picks top 5 by rating with some variance
  const sorted = [...pool].sort((a, b) => (b.rating + Math.random() * 10 - 5) - (a.rating + Math.random() * 10 - 5));
  const roster = sorted.slice(0, 5).map((p) => ({
    id: p.id,
    name: p.name,
    rating: p.rating,
    position: p.positions[0],
  }));
  const avgRating = roster.reduce((s, p) => s + p.rating, 0) / roster.length;

  return {
    user_id: `cpu-${nameIndex}`,
    display_name: CPU_NAMES[nameIndex % CPU_NAMES.length],
    avatar_url: null,
    roster,
    team_rating: Math.round(avgRating * 10) / 10,
    joined_at: new Date().toISOString(),
    is_cpu: true,
  };
}

/** GET: fetch tournament info + pool players. */
export async function GET() {
  const supabase = serviceClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  const week = currentWeek();
  const pool = weekPool(week);

  // Ensure tournament exists — seed with 6 CPUs so it looks active
  let { data: tournament } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", week)
    .single();

  if (!tournament) {
    const seedPool = getPool(pool.id);
    const cpuEntries: TournamentEntry[] = [];
    for (let i = 0; i < 6; i++) {
      cpuEntries.push(cpuEntry(seedPool, i));
    }
    const { data: created } = await supabase
      .from("daily_tournaments")
      .insert({ date: week, pool_id: pool.id, pool_name: pool.name, entries: cpuEntries })
      .select()
      .single();
    tournament = created;
  }

  // Get pool players — cap at 40, seeded by week so everyone gets the same set
  const fullPool = getPool(pool.id);
  const TOURNAMENT_POOL_SIZE = 40;
  let tournamentPlayers = fullPool;
  if (fullPool.length > TOURNAMENT_POOL_SIZE) {
    // Deterministic shuffle seeded by week string
    const shuffled = [...fullPool];
    let seed = 0;
    for (let i = 0; i < week.length; i++) seed = ((seed << 5) - seed + week.charCodeAt(i)) | 0;
    for (let i = shuffled.length - 1; i > 0; i--) {
      seed = ((seed * 1103515245 + 12345) & 0x7fffffff);
      const j = seed % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    tournamentPlayers = shuffled.slice(0, TOURNAMENT_POOL_SIZE);
  }
  const players = tournamentPlayers.map((p) => ({
    id: p.id,
    name: p.name,
    number: p.number,
    rating: p.rating,
    positions: p.positions,
    teams: p.teams,
    era: p.era,
  }));

  // Last week
  const weekNum = parseInt(week.split("W")[1]);
  const lastWeek = week.replace(`W${String(weekNum).padStart(2, "0")}`, `W${String(Math.max(1, weekNum - 1)).padStart(2, "0")}`);
  const { data: previous } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", lastWeek)
    .single();

  return NextResponse.json({
    tournament,
    previous: previous ?? null,
    pool,
    players,
    week,
  });
}

/** POST: submit sealed list for this week's tournament. */
export async function POST(request: Request) {
  const supabase = serviceClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in to enter" }, { status: 401 });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return NextResponse.json({ error: "Session expired" }, { status: 401 });
  const userId = authData.user.id;

  let body: { bids: SealedBid[] } | undefined;
  try {
    body = (await request.json()) as { bids: SealedBid[] };
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!body?.bids || !Array.isArray(body.bids)) {
    return NextResponse.json({ error: "Bids required" }, { status: 400 });
  }

  // Validate individual bids (each must be 0-25)
  for (const b of body.bids) {
    if (b.amount < 0 || b.amount > BUDGET) {
      return NextResponse.json({ error: `Each bid must be $0-$${BUDGET}` }, { status: 400 });
    }
  }

  const week = currentWeek();
  const poolInfo = weekPool(week);

  let { data: tournament } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", week)
    .single();

  if (!tournament) {
    const { data: created } = await supabase
      .from("daily_tournaments")
      .insert({ date: week, pool_id: poolInfo.id, pool_name: poolInfo.name })
      .select()
      .single();
    tournament = created;
  }

  if (!tournament) return NextResponse.json({ error: "Tournament error" }, { status: 500 });
  if (tournament.status !== "open") return NextResponse.json({ error: "Tournament is full or resolved" }, { status: 400 });

  const entries = (tournament.entries as TournamentEntry[]) ?? [];

  // Check existing entry
  const existingIdx = entries.findIndex((e) => e.user_id === userId);

  // Resolve sealed list using the same 40-player subset
  const fullPool = getPool(poolInfo.id);
  const TOURNAMENT_POOL_SIZE = 40;
  let pool: Player[] = fullPool;
  if (fullPool.length > TOURNAMENT_POOL_SIZE) {
    const shuffled = [...fullPool];
    let seed = 0;
    for (let i = 0; i < week.length; i++) seed = ((seed << 5) - seed + week.charCodeAt(i)) | 0;
    for (let i = shuffled.length - 1; i > 0; i--) {
      seed = ((seed * 1103515245 + 12345) & 0x7fffffff);
      const j = seed % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    pool = shuffled.slice(0, TOURNAMENT_POOL_SIZE);
  }
  const cpuBids = cpuSealedList(pool);
  const roster = resolveSealedList(pool, body.bids, cpuBids);
  const teamRating = roster.length > 0 ? Math.round((roster.reduce((s, p) => s + p.rating, 0) / roster.length) * 10) / 10 : 0;

  // Get profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", userId)
    .single();

  const entry: TournamentEntry = {
    user_id: userId,
    display_name: (profile?.display_name as string) ?? "GM",
    avatar_url: (profile?.avatar_url as string) ?? null,
    roster,
    team_rating: teamRating,
    joined_at: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    // Replace if better
    if (teamRating > entries[existingIdx].team_rating) {
      entries[existingIdx] = entry;
    } else {
      return NextResponse.json({ ok: true, roster, teamRating, message: "Kept your better team", entries: entries.length });
    }
  } else {
    // If there are CPU entries and we're at capacity, bump the weakest CPU
    const cpuEntries = entries.filter((e) => e.is_cpu);
    if (entries.length >= MAX_ENTRIES && cpuEntries.length > 0) {
      // Remove weakest CPU
      const weakest = cpuEntries.reduce((w, e) => (e.team_rating < w.team_rating ? e : w));
      const weakIdx = entries.findIndex((e) => e.user_id === weakest.user_id);
      if (weakIdx >= 0) entries.splice(weakIdx, 1);
    }
    entries.push(entry);
  }

  // Resolve when all 8 slots are human (no CPUs left)
  const cpuRemaining = entries.filter((e) => e.is_cpu).length;
  const newStatus = cpuRemaining === 0 && entries.length >= MAX_ENTRIES ? "full" : "open";

  await supabase
    .from("daily_tournaments")
    .update({ entries, status: newStatus })
    .eq("id", tournament.id);

  // Auto-resolve if full
  if (newStatus === "full") {
    await resolveTournament(supabase, tournament.id, entries);
  }

  return NextResponse.json({ ok: true, roster, teamRating, entries: entries.length, status: newStatus });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveTournament(db: any, tournamentId: string, humanEntries: TournamentEntry[]) {
  // Fill with CPU entries if < 8
  const entries = [...humanEntries];
  const poolInfo = weekPool(currentWeek());
  const pool = getPool(poolInfo.id);
  let cpuIdx = 0;
  while (entries.length < MAX_ENTRIES) {
    entries.push(cpuEntry(pool, cpuIdx++));
  }

  // Seed by rating
  const seeded = entries.sort((a, b) => b.team_rating - a.team_rating);

  const matchups: [number, number][] = [[0, 7], [3, 4], [1, 6], [2, 5]];
  const bracket: { round: number; match: number; p1: string; p2: string; winner: string; score: string }[] = [];

  const qf: TournamentEntry[] = [];
  for (let i = 0; i < matchups.length; i++) {
    const [a, b] = matchups[i];
    const r = sim(seeded[a], seeded[b]);
    bracket.push({ round: 1, match: i, p1: seeded[a].display_name, p2: seeded[b].display_name, winner: r.winner.display_name, score: r.score });
    qf.push(r.winner);
  }

  const sf: TournamentEntry[] = [];
  for (let i = 0; i < 2; i++) {
    const r = sim(qf[i * 2], qf[i * 2 + 1]);
    bracket.push({ round: 2, match: i, p1: qf[i * 2].display_name, p2: qf[i * 2 + 1].display_name, winner: r.winner.display_name, score: r.score });
    sf.push(r.winner);
  }

  const final = sim(sf[0], sf[1]);
  bracket.push({ round: 3, match: 0, p1: sf[0].display_name, p2: sf[1].display_name, winner: final.winner.display_name, score: final.score });

  await db
    .from("daily_tournaments")
    .update({ status: "resolved", bracket, entries, winner_id: final.winner.user_id, winner_name: final.winner.display_name, resolved_at: new Date().toISOString() })
    .eq("id", tournamentId);
}

function sim(p1: TournamentEntry, p2: TournamentEntry) {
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
