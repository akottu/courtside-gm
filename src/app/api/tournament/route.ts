import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { notifyMany } from "@/server/notify";
import { COINS } from "@/domain/progression/coins";
import {
  createGroupDraft,
  playBracket,
  resolveGroupDraft,
  groupRatingChanges,
  type GroupLine,
} from "@/domain/pvp/groupDraft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { THEMES } from "@/domain/progression/dailyThemes";
import { CATEGORIES } from "@/domain/players/categories";
import { STARTING_BUDGET, type CategoryId, type Player } from "@/domain/types";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";

const MAX_ENTRIES = 8;
const BUDGET = 25;
const TOURNAMENT_POOL_SIZE = 40;

const CPU_NAMES = [
  "Jordan M.",
  "Marcus T.",
  "Chris W.",
  "Darius J.",
  "Malik R.",
  "Tyler B.",
  "Brandon K.",
  "Jaylen H.",
  "Devon P.",
  "Andre S.",
  "Isaiah C.",
  "Nate L.",
  "Cameron D.",
  "Xavier G.",
  "Khalil F.",
  "Ryan A.",
];

interface SealedBid {
  playerId: number;
  amount: number;
}

/**
 * Keep only well-formed bids on players in this week's pool: whole-dollar
 * amounts from 0 to the starting budget, one bid per player.
 */
function sanitizeBids(raw: unknown[], poolId: string): SealedBid[] {
  const valid = new Set(getPool(poolId as CategoryId).map((p) => p.id));
  const seen = new Set<number>();
  const bids: SealedBid[] = [];
  for (const b of raw) {
    if (!b || typeof b !== "object") continue;
    const { playerId, amount } = b as Record<string, unknown>;
    if (typeof playerId !== "number" || !valid.has(playerId) || seen.has(playerId)) continue;
    if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0 || amount > STARTING_BUDGET) continue;
    seen.add(playerId);
    bids.push({ playerId, amount });
  }
  return bids;
}

interface TournamentEntry {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  bids: SealedBid[]; // Raw bids — not resolved until all 8 are in
  team_rating?: number; // Only populated after resolution
  joined_at: string;
  is_cpu?: boolean;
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
    "modern-day",
    "all-stars",
    "hall-of-fame",
    "champions",
    "2020s-stars",
    "2010s-stars",
    "2000s-stars",
    "1990s-stars",
    "lakers-legends",
    "celtics-legends",
    "warriors-legends",
    "bulls-legends",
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
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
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

const ELO_START = 1200;

async function resolveTournament(
  db: SupabaseClient,
  tournamentId: string,
  poolId: string,
  week: string,
  rawEntries: TournamentEntry[],
) {
  // Fill with CPUs if < 8
  const entries = [...rawEntries];
  const pool = seededPool(poolId, week);
  let cpuIdx = 0;
  while (entries.length < MAX_ENTRIES) {
    entries.push(cpuEntry(pool, cpuIdx++));
  }

  // ── Create a real group match so results use the standard /group/[id] page ──

  // 1. Create group_matches row
  const hostEntry = entries.find((e) => !e.is_cpu) ?? entries[0];
  const { data: gm, error: gmErr } = await db
    .from("group_matches")
    .insert({
      code: `T${week.replace(/\D/g, "")}`,
      category: poolId,
      size: entries.length,
      visibility: "private",
      pace: "async",
      format: "sealed",
      host_id: hostEntry.user_id,
      host_name: hostEntry.display_name,
      host_plays: true,
    })
    .select("id, version")
    .single();
  if (gmErr || !gm) {
    console.error("Failed to create group match for tournament:", gmErr);
    return;
  }
  const matchId = gm.id as string;

  // 2. Create seed for deterministic resolution
  await db.from("group_secrets").insert({ match_id: matchId, seed: randomUUID() });

  // 3. Add members
  for (const entry of entries) {
    await db.from("group_members").insert({
      match_id: matchId,
      user_id: entry.user_id,
      name: entry.display_name,
      cpu: entry.is_cpu ?? false,
      submitted: true,
    });
  }

  // 4. Create group draft state
  const fullPool = getPool(poolId);
  const members = entries.map((e) => ({ userId: e.user_id, name: e.display_name }));
  const { data: seedRow } = await db.from("group_secrets").select("seed").eq("match_id", matchId).single();
  const seed = (seedRow?.seed as string) ?? randomUUID();

  const draft = withSeed(seed, () => createGroupDraft(poolId as CategoryId, fullPool, members));

  // 5. Convert tournament bids to GroupLine lists and store them
  for (const entry of entries) {
    const list: GroupLine[] = draft.pool.map((p) => {
      const bid = entry.bids.find((b) => b.playerId === p.id);
      const amount = bid?.amount ?? 0;
      return { player_id: p.id, passed: amount === 0, amount };
    });
    await db.from("group_lists").upsert({
      match_id: matchId,
      user_id: entry.user_id,
      list,
    });
  }

  // 6. Resolve the draft and play the bracket — exactly like the group system
  const { data: listRows } = await db.from("group_lists").select("user_id, list").eq("match_id", matchId);
  const allPassList = draft.pool.map((p) => ({ player_id: p.id, passed: true, amount: 0 }));
  const lists: GroupLine[][] = draft.seats.map(
    (seat) =>
      ((listRows ?? []).find((r: { user_id: string }) => r.user_id === seat.userId)?.list as GroupLine[] | undefined) ??
      allPassList,
  );

  const { final, results } = withSeed(seed, () => {
    const final = resolveGroupDraft(draft, lists);
    return { final, results: playBracket(final) };
  });

  // 7. Write the resolved state to the group match
  await db
    .from("group_matches")
    .update({
      status: "done",
      state: final,
      results,
      size: entries.length,
      version: (gm.version as number) + 1,
      last_move_at: new Date().toISOString(),
    })
    .eq("id", matchId);

  // 8. Update tournament with winner and group_match_id
  const champion = final.seats[results.champion];
  await db
    .from("daily_tournaments")
    .update({
      status: "resolved",
      entries,
      winner_id: champion.userId,
      winner_name: champion.name,
      group_match_id: matchId,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", tournamentId);

  // 9. Award coins by placement
  for (let seat = 0; seat < final.seats.length; seat++) {
    const s = final.seats[seat];
    if (s.userId.startsWith("cpu-")) continue;
    const place = results.place[seat];
    let amount: number;
    if (place === 1) amount = COINS.TOURNAMENT_1ST;
    else if (place === 2) amount = COINS.TOURNAMENT_2ND;
    else if (place <= 4) amount = COINS.TOURNAMENT_3RD;
    else amount = COINS.TOURNAMENT_5TH;
    void db.rpc("award_coins_server", { uid: s.userId, amount }).then(null, () => {});
  }

  // 10. Rate players (same as group matches)
  const ids = final.seats.map((s) => s.userId);
  const cpuIds = new Set(entries.filter((e) => e.is_cpu).map((e) => e.user_id));
  const { data: current } = await db
    .from("ratings")
    .select("user_id, rating, wins, losses")
    .eq("format", "group")
    .in("user_id", ids);
  const cur = (id: string) =>
    (current ?? []).find((r: { user_id: string }) => r.user_id === id) ?? { rating: ELO_START, wins: 0, losses: 0 };
  const changes = groupRatingChanges(results, (seat) => cur(ids[seat]).rating as number).map((c, seat) =>
    cpuIds.has(ids[seat]) ? Math.min(0, c) : c,
  );
  const upserts = ids.map((id, seat) => {
    const c = cur(id);
    const won = results.champion === seat;
    return {
      user_id: id,
      format: "group",
      rating: (c.rating as number) + changes[seat],
      wins: (c.wins as number) + (won ? 1 : 0),
      losses: (c.losses as number) + (won ? 0 : 1),
      updated_at: new Date().toISOString(),
    };
  });
  for (const u of upserts) {
    if (u.user_id.startsWith("cpu-")) continue;
    void db
      .from("ratings")
      .upsert(u, { onConflict: "user_id,format" })
      .then(null, () => {});
  }

  // Notify all human entrants that the tournament is done
  const humanIds = ids.filter((id) => !cpuIds.has(id));
  notifyMany(
    humanIds,
    "challenge_available",
    `Weekly Tournament finished — ${champion.name} won!`,
    "Check results and see how you placed",
    matchId ? `/group/${matchId}` : undefined,
  );
}

/** GET: fetch tournament info + pool players. */
export async function GET() {
  const supabase = serviceClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 500 });

  const week = currentWeek();
  const pool = weekPool(week);

  let { data: tournament } = await supabase.from("daily_tournaments").select("*").eq("date", week).single();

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
    id: p.id,
    name: p.name,
    number: p.number,
    rating: p.rating,
    positions: p.positions,
    teams: p.teams,
    era: p.era,
    ...(p.season ? { season: p.season } : {}),
  }));

  // Last week
  const weekNum = parseInt(week.split("W")[1]);
  const lastWeek = week.replace(
    `W${String(weekNum).padStart(2, "0")}`,
    `W${String(Math.max(1, weekNum - 1)).padStart(2, "0")}`,
  );
  const { data: previous } = await supabase.from("daily_tournaments").select("*").eq("date", lastWeek).single();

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

  let body: { bids: unknown[] } | undefined;
  try {
    body = (await request.json()) as { bids: unknown[] };
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (!body?.bids || !Array.isArray(body.bids)) {
    return NextResponse.json({ error: "Bids required" }, { status: 400 });
  }

  const week = currentWeek();
  const poolInfo = weekPool(week);
  const bids = sanitizeBids(body.bids.slice(0, 500), poolInfo.id);

  let { data: tournament } = await supabase.from("daily_tournaments").select("*").eq("date", week).single();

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
    bids,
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
