import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { COINS } from "@/lib/coins";
import { getPool } from "@/lib/pools";
import { THEMES } from "@/lib/dailyThemes";
import { CATEGORIES } from "@/lib/categories";
import type { Player } from "@/lib/types";

export const runtime = "nodejs";

const MAX_ENTRIES = 8;
const BUDGET = 25;
const ROSTER_SIZE = 5;
const TOURNAMENT_POOL_SIZE = 40;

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
  bids: SealedBid[];         // Raw bids — not resolved until all 8 are in
  roster?: RosterPlayer[];   // Only populated after resolution
  team_rating?: number;      // Only populated after resolution
  joined_at: string;
  is_cpu?: boolean;
}

interface RosterPlayer {
  id: number;
  name: string;
  rating: number;
  position: string;
}

interface BracketMatch {
  round: number;
  match: number;
  p1: string;
  p2: string;
  winner: string;
  score: string;
}

function currentWeek(): string {
  const now = new Date();
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const jan1 = new Date(eastern.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((eastern.getTime() - jan1.getTime()) / 86400000) + 1;
  const weekNum = Math.ceil((dayOfYear + jan1.getDay()) / 7);
  return `${eastern.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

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
  return { id: poolId, name: cat?.name ?? (theme ? theme.name : poolId) };
}

/** Deterministic seeded shuffle for the week. */
function seededPool(poolId: string, week: string): Player[] {
  const fullPool = getPool(poolId);
  if (fullPool.length <= TOURNAMENT_POOL_SIZE) return fullPool;
  const shuffled = [...fullPool];
  let seed = 0;
  for (let i = 0; i < week.length; i++) seed = ((seed << 5) - seed + week.charCodeAt(i)) | 0;
  for (let i = shuffled.length - 1; i > 0; i--) {
    seed = ((seed * 1103515245 + 12345) & 0x7fffffff);
    const j = seed % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, TOURNAMENT_POOL_SIZE);
}

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

/** Generate CPU sealed bids proportional to rating with noise. */
function cpuBids(players: Player[]): SealedBid[] {
  const totalRating = players.reduce((s, p) => s + p.rating, 0);
  const sorted = [...players].sort((a, b) => b.rating - a.rating);
  const bids: SealedBid[] = [];
  let budget = BUDGET * 1.5; // CPUs overbid a bit

  for (const p of sorted) {
    const base = (p.rating / totalRating) * BUDGET * 2;
    const noise = (Math.random() - 0.5) * 4;
    const bid = Math.max(0, Math.min(BUDGET, Math.round(base + noise)));
    bids.push({ playerId: p.id, amount: bid });
    budget -= bid;
    if (budget <= 0) {
      // Rest are $0
      for (const remaining of sorted.slice(sorted.indexOf(p) + 1)) {
        if (!bids.some((b) => b.playerId === remaining.id)) {
          bids.push({ playerId: remaining.id, amount: 0 });
        }
      }
      break;
    }
  }
  // Fill any missing
  for (const p of players) {
    if (!bids.some((b) => b.playerId === p.id)) {
      bids.push({ playerId: p.id, amount: 0 });
    }
  }
  return bids;
}

function cpuEntry(players: Player[], idx: number): TournamentEntry {
  return {
    user_id: `cpu-${idx}`,
    display_name: CPU_NAMES[idx % CPU_NAMES.length],
    avatar_url: null,
    bids: cpuBids(players),
    joined_at: new Date().toISOString(),
    is_cpu: true,
  };
}

/**
 * Resolve the entire draft: all 8 entrants' bids compete player by player.
 * Players are resolved in pool order. Highest bid wins, ties = coin flip.
 * Each entrant has a $25 budget — if a win would exceed their remaining
 * budget, that bid is skipped.
 */
function resolveDraft(players: Player[], entries: TournamentEntry[]): TournamentEntry[] {
  // Track each entrant's remaining budget and won players
  const state = entries.map((e) => ({
    entry: e,
    budgetLeft: BUDGET,
    won: [] as { player: Player; cost: number }[],
    bidMap: new Map(e.bids.map((b) => [b.playerId, b.amount])),
  }));

  // Go through each player in pool order
  for (const player of players) {
    // Collect all bids for this player
    const bidsForPlayer = state.map((s) => ({
      state: s,
      amount: s.bidMap.get(player.id) ?? 0,
    })).filter((b) => b.amount > 0 && b.state.budgetLeft >= b.amount);

    if (bidsForPlayer.length === 0) continue;

    // Sort by bid amount desc, then random for ties
    bidsForPlayer.sort((a, b) => {
      if (b.amount !== a.amount) return b.amount - a.amount;
      return Math.random() - 0.5; // coin flip on ties
    });

    // Winner is the highest bidder who can afford it
    const winner = bidsForPlayer[0];
    winner.state.budgetLeft -= winner.amount;
    winner.state.won.push({ player, cost: winner.amount });
  }

  // Build rosters from won players (best 5 by rating, respecting positions)
  return entries.map((e, i) => {
    const s = state[i];
    const positions = ["PG", "SG", "SF", "PF", "C"];
    const roster: RosterPlayer[] = [];
    const filled = new Set<string>();

    // Sort won players by rating
    const sorted = [...s.won].sort((a, b) => b.player.rating - a.player.rating);

    // First pass: natural positions
    for (const { player: p } of sorted) {
      if (roster.length >= ROSTER_SIZE) break;
      const pos = p.positions.find((pos) => !filled.has(pos));
      if (pos) {
        roster.push({ id: p.id, name: p.name, rating: p.rating, position: pos });
        filled.add(pos);
      }
    }
    // Second pass: fill remaining
    for (const { player: p } of sorted) {
      if (roster.length >= ROSTER_SIZE) break;
      if (roster.some((r) => r.id === p.id)) continue;
      const openPos = positions.find((pos) => !filled.has(pos));
      if (openPos) {
        roster.push({ id: p.id, name: p.name, rating: p.rating, position: openPos });
        filled.add(openPos);
      }
    }

    const teamRating = roster.length > 0
      ? Math.round((roster.reduce((sum, r) => sum + r.rating, 0) / roster.length) * 10) / 10
      : 0;

    return { ...e, roster, team_rating: teamRating };
  });
}

function sim(r1: number, r2: number) {
  let w1 = 0, w2 = 0;
  for (let g = 0; g < 7 && w1 < 4 && w2 < 4; g++) {
    const s1 = 70 + r1 * 0.7 + (Math.random() * 22 - 11);
    const s2 = 70 + r2 * 0.7 + (Math.random() * 22 - 11);
    if (s1 > s2) w1++; else w2++;
  }
  if (w1 === w2) { if (Math.random() < 0.5) w1++; else w2++; }
  return { w1, w2, score: w1 > w2 ? `${w1}-${w2}` : `${w2}-${w1}` };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveTournament(db: any, tournamentId: string, poolId: string, week: string, rawEntries: TournamentEntry[]) {
  // Fill with CPUs if < 8
  const entries = [...rawEntries];
  const pool = seededPool(poolId, week);
  let cpuIdx = 0;
  while (entries.length < MAX_ENTRIES) {
    entries.push(cpuEntry(pool, cpuIdx++));
  }

  // Resolve the draft — all 8 entrants' bids compete against each other
  const resolved = resolveDraft(pool, entries);

  // Seed bracket by team rating
  const seeded = [...resolved].sort((a, b) => (b.team_rating ?? 0) - (a.team_rating ?? 0));

  const matchups: [number, number][] = [[0, 7], [3, 4], [1, 6], [2, 5]];
  const bracket: BracketMatch[] = [];

  const qf: typeof seeded = [];
  for (let i = 0; i < matchups.length; i++) {
    const [a, b] = matchups[i];
    const r = sim(seeded[a].team_rating ?? 0, seeded[b].team_rating ?? 0);
    const winner = r.w1 > r.w2 ? seeded[a] : seeded[b];
    bracket.push({ round: 1, match: i, p1: seeded[a].display_name, p2: seeded[b].display_name, winner: winner.display_name, score: r.score });
    qf.push(winner);
  }

  const sf: typeof seeded = [];
  for (let i = 0; i < 2; i++) {
    const r = sim(qf[i * 2].team_rating ?? 0, qf[i * 2 + 1].team_rating ?? 0);
    const winner = r.w1 > r.w2 ? qf[i * 2] : qf[i * 2 + 1];
    bracket.push({ round: 2, match: i, p1: qf[i * 2].display_name, p2: qf[i * 2 + 1].display_name, winner: winner.display_name, score: r.score });
    sf.push(winner);
  }

  const finalR = sim(sf[0].team_rating ?? 0, sf[1].team_rating ?? 0);
  const champion = finalR.w1 > finalR.w2 ? sf[0] : sf[1];
  bracket.push({ round: 3, match: 0, p1: sf[0].display_name, p2: sf[1].display_name, winner: champion.display_name, score: finalR.score });

  await db
    .from("daily_tournaments")
    .update({
      status: "resolved",
      entries: resolved,
      bracket,
      winner_id: champion.user_id,
      winner_name: champion.display_name,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", tournamentId);

  // ── Award coins by placement ──────────────────────────────────────
  // 1st = champion, 2nd = finals loser, 3rd-4th = lost in semis, 5th-8th = lost in QF
  const finalistId = sf[0].user_id === champion.user_id ? sf[1].user_id : sf[0].user_id;
  const qfWinnerIds = new Set(qf.map((e) => e.user_id)); // made it past quarters

  for (const entry of seeded) {
    if (entry.is_cpu || !entry.user_id) continue;
    let amount: number;
    if (entry.user_id === champion.user_id) {
      amount = COINS.TOURNAMENT_1ST;
    } else if (entry.user_id === finalistId) {
      amount = COINS.TOURNAMENT_2ND;
    } else if (qfWinnerIds.has(entry.user_id)) {
      amount = COINS.TOURNAMENT_3RD; // won QF, lost in semis = 3rd-4th
    } else {
      amount = COINS.TOURNAMENT_5TH; // lost in QF = 5th-8th
    }
    void db.rpc("award_coins_server", { uid: entry.user_id, amount }).then(null, () => {});
  }
}

/** GET: fetch tournament info + pool players. */
export async function GET() {
  const supabase = serviceClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  const week = currentWeek();
  const pool = weekPool(week);

  let { data: tournament } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", week)
    .single();

  if (!tournament) {
    // Seed with 6 CPUs
    const tournamentPool = seededPool(pool.id, week);
    const cpuEntries: TournamentEntry[] = [];
    for (let i = 0; i < 6; i++) cpuEntries.push(cpuEntry(tournamentPool, i));
    const { data: created } = await supabase
      .from("daily_tournaments")
      .insert({ date: week, pool_id: pool.id, pool_name: pool.name, entries: cpuEntries })
      .select()
      .single();
    tournament = created;
  }

  const players = seededPool(pool.id, week).map((p) => ({
    id: p.id, name: p.name, number: p.number, rating: p.rating,
    positions: p.positions, teams: p.teams, era: p.era,
  }));

  // Last week
  const weekNum = parseInt(week.split("W")[1]);
  const lastWeek = week.replace(`W${String(weekNum).padStart(2, "0")}`, `W${String(Math.max(1, weekNum - 1)).padStart(2, "0")}`);
  const { data: previous } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", lastWeek)
    .single();

  return NextResponse.json({ tournament, previous: previous ?? null, pool, players, week });
}

/** POST: submit sealed bids for this week's tournament. */
export async function POST(request: Request) {
  const supabase = serviceClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in to enter" }, { status: 401 });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return NextResponse.json({ error: "Session expired" }, { status: 401 });
  const userId = authData.user.id;

  let body: { bids: SealedBid[] } | undefined;
  try { body = (await request.json()) as { bids: SealedBid[] }; } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (!body?.bids || !Array.isArray(body.bids)) {
    return NextResponse.json({ error: "Bids required" }, { status: 400 });
  }

  const week = currentWeek();
  const poolInfo = weekPool(week);

  let { data: tournament } = await supabase
    .from("daily_tournaments")
    .select("*")
    .eq("date", week)
    .single();

  if (!tournament) {
    const tournamentPool = seededPool(poolInfo.id, week);
    const cpuEntries: TournamentEntry[] = [];
    for (let i = 0; i < 6; i++) cpuEntries.push(cpuEntry(tournamentPool, i));
    const { data: created } = await supabase
      .from("daily_tournaments")
      .insert({ date: week, pool_id: poolInfo.id, pool_name: poolInfo.name, entries: cpuEntries })
      .select()
      .single();
    tournament = created;
  }

  if (!tournament) return NextResponse.json({ error: "Tournament error" }, { status: 500 });
  if (tournament.status !== "open") return NextResponse.json({ error: "Tournament is closed" }, { status: 400 });

  const entries = (tournament.entries as TournamentEntry[]) ?? [];
  const existingIdx = entries.findIndex((e) => e.user_id === userId);

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", userId)
    .single();

  const entry: TournamentEntry = {
    user_id: userId,
    display_name: (profile?.display_name as string) ?? "GM",
    avatar_url: (profile?.avatar_url as string) ?? null,
    bids: body.bids,
    joined_at: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    // Replace existing entry with new bids
    entries[existingIdx] = entry;
  } else {
    // Replace a CPU with this human entry
    const cpuIdx = entries.findIndex((e) => e.is_cpu);
    if (cpuIdx >= 0) entries.splice(cpuIdx, 1);
    entries.push(entry);
  }

  // Check if all 8 slots are human → auto-resolve
  const cpuRemaining = entries.filter((e) => e.is_cpu).length;
  const shouldResolve = cpuRemaining === 0 && entries.length >= MAX_ENTRIES;

  await supabase
    .from("daily_tournaments")
    .update({ entries, status: shouldResolve ? "full" : "open" })
    .eq("id", tournament.id);

  if (shouldResolve) {
    await resolveTournament(supabase, tournament.id, tournament.pool_id as string, week, entries);
  }

  const humanCount = entries.filter((e) => !e.is_cpu).length;
  return NextResponse.json({
    ok: true,
    message: "Bids locked in!",
    humanCount,
    totalEntries: entries.length,
    status: shouldResolve ? "resolved" : "open",
  });
}
