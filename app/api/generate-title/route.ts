import { NextResponse } from "next/server";
import { writeRecap } from "@/lib/recapAI";
import { parseGmTitle } from "@/lib/parseGmTitle";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

// The Creator's account — never regenerate their title.
const CREATOR_ID = "2cf5de8c-443a-4074-9270-f2be934cd6a4";

const SYSTEM = [
  "You generate unique GM nicknames for players of a basketball drafting game called Courtside GM.",
  "A nickname is 1-3 words that captures their playstyle, reputation, or vibe based on their stats.",
  "",
  "Rules:",
  "- Output ONLY the nickname, nothing else. No quotes, no explanation, no period.",
  "- 1-3 words. Be creative with the format — don't always use 'The ___'.",
  "- Mix it up: use styles like 'Ice Veins', 'Heartbreak Kid', 'Cold Blooded',",
  "  'Budget Assassin', 'Walking Bucket', 'Roster Surgeon', 'Cap Space King',",
  "  'Auction Shark', 'Draft Whisperer', 'Comeback Machine', 'Sweep City',",
  "  'Franchise Savant', 'Bargain Hunter', 'Stat Sheet Stuffer'.",
  "- Think basketball culture: scouting reports, 2K badges, playground nicknames, GM reputations.",
  "- The nickname MUST be different from every name in the TAKEN list below.",
  "- The nickname should feel earned — rooted in what the stats actually show.",
  "- Focus on what CHANGED recently (marked with ⭐). The new nickname should reflect the new milestone.",
  "- After the nickname, on a NEW LINE, write a single short sentence (under 15 words) explaining why.",
  "  Format: NICKNAME\\nBecause they...",
  "  IMPORTANT: The reason line must NOT include specific numbers or counts.",
  "  Say what they're known for, not how many times they did it.",
  "  BAD:  'They've swept 22 series while grinding through 37 comeback wins.'",
  "  GOOD: 'Known for dominating series and clawing back from the brink.'",
  "  GOOD: 'Always in it, never finishing — heartbreak follows them around.'",
  "  Example output:",
  "  Heartbreak Kid",
  "  Always in it, never finishing — heartbreak follows them around.",
].join("\n");

interface TitleStats {
  display_name: string;
  games: number;
  wins: number;
  losses: number;
  avg_rating: number;
  sweeps: number;
  comebacks: number;
  heartbreakers: number;
  fav_pool: string;
  best_team: number;
  worst_winning_team: number | null;
}

/**
 * Build a compact basis string from the stats that matter for nicknames.
 * We bucket values so small changes (e.g. avg_rating 82.1 → 82.3) don't trigger a regen.
 */
function buildBasis(stats: TitleStats, streak: number): string {
  // Bucket wins into milestones: 1, 3, 5, 10, 15, 20, 30, 50, 75, 100
  const winBucket = [1, 3, 5, 10, 15, 20, 30, 50, 75, 100, 150, 200].filter((n) => stats.wins >= n).pop() ?? 0;
  const lossBucket = [1, 3, 5, 10, 20, 30, 50].filter((n) => stats.losses >= n).pop() ?? 0;
  // Win rate bucket: round to nearest 10%
  const winPctBucket = stats.games > 0 ? Math.round((stats.wins / stats.games) * 10) * 10 : 0;
  // Streak: the actual current value
  const streakBucket = streak;
  // Sweeps/comebacks/heartbreakers: exact count matters
  const parts = [
    `w:${winBucket}`,
    `l:${lossBucket}`,
    `pct:${winPctBucket}`,
    `str:${streakBucket}`,
    `sw:${stats.sweeps}`,
    `cb:${stats.comebacks}`,
    `hb:${stats.heartbreakers}`,
    `fav:${stats.fav_pool}`,
    `best:${Math.round(stats.best_team)}`,
  ];
  return parts.join("|");
}

/**
 * Compare old and new basis strings and return what changed.
 */
function getChanges(oldBasis: string | null, newBasis: string): string[] {
  if (!oldBasis) return ["first_game"];
  const oldParts = new Map(
    oldBasis.split("|").map((p) => {
      const [k, v] = p.split(":");
      return [k, v];
    }),
  );
  const newParts = new Map(
    newBasis.split("|").map((p) => {
      const [k, v] = p.split(":");
      return [k, v];
    }),
  );
  const changes: string[] = [];
  const labels: Record<string, string> = {
    w: "win milestone",
    l: "loss milestone",
    pct: "win rate",
    str: "streak",
    sw: "sweep count",
    cb: "comeback count",
    hb: "heartbreaker count",
    fav: "favorite pool",
    best: "best team",
  };
  newParts.forEach((val, key) => {
    if (oldParts.get(key) !== val && labels[key]) {
      changes.push(labels[key]);
    }
  });
  return changes;
}

function buildTitlePrompt(
  stats: TitleStats,
  currentTitle: string | null,
  takenTitles: string[],
  changes: string[],
): string {
  const winPct = stats.games > 0 ? ((stats.wins / stats.games) * 100).toFixed(0) : "0";
  const changeStr = changes.length > 0 ? `\n⭐ What changed since last nickname: ${changes.join(", ")}\n` : "";
  return [
    `GM: ${stats.display_name}`,
    currentTitle ? `Current nickname: ${currentTitle}` : "",
    `Record: ${stats.wins}-${stats.losses} (${stats.games} games, ${winPct}% win rate)`,
    `Average team rating: ${stats.avg_rating}`,
    `Sweeps (4-0 wins): ${stats.sweeps}`,
    `Comebacks (4-3 wins): ${stats.comebacks}`,
    `Heartbreakers (3-4 losses): ${stats.heartbreakers}`,
    `Favorite pool: ${stats.fav_pool}`,
    `Best team ever: ${stats.best_team}`,
    stats.worst_winning_team ? `Worst team they still won with: ${stats.worst_winning_team}` : "",
    changeStr,
    `TAKEN (do not use any of these): ${takenTitles.length > 0 ? takenTitles.join(", ") : "none"}`,
    "",
    "Generate their GM nickname.",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!url || !serviceKey || !apiKey) {
    return NextResponse.json({ title: null }, { status: 500 });
  }

  let body: { userId: string } | undefined;
  try {
    body = (await request.json()) as { userId: string };
  } catch {
    return NextResponse.json({ title: null }, { status: 400 });
  }

  const userId = body?.userId;
  if (!userId || typeof userId !== "string") {
    return NextResponse.json({ title: null }, { status: 400 });
  }

  // Never change The Creator's title
  if (userId === CREATOR_ID) {
    return NextResponse.json({ title: "The Creator" });
  }

  const supabase = createClient(url, serviceKey);

  // Get player stats
  const { data: statsRows } = await supabase.rpc("get_player_title_stats", {
    p_user_id: userId,
  });

  if (!statsRows || statsRows.length === 0) {
    return NextResponse.json({ title: null });
  }

  const raw = statsRows[0] as Record<string, unknown>;
  const games = Number(raw.games ?? 0);

  if (games === 0) {
    return NextResponse.json({ title: null });
  }

  const stats: TitleStats = {
    display_name: String(raw.display_name),
    games,
    wins: Number(raw.wins ?? 0),
    losses: Number(raw.losses ?? 0),
    avg_rating: Number(raw.avg_rating ?? 0),
    sweeps: Number(raw.sweeps ?? 0),
    comebacks: Number(raw.comebacks ?? 0),
    heartbreakers: Number(raw.heartbreakers ?? 0),
    fav_pool: String(raw.fav_pool ?? "unknown"),
    best_team: Number(raw.best_team ?? 0),
    worst_winning_team: raw.worst_winning_team ? Number(raw.worst_winning_team) : null,
  };

  // Get current profile including the basis
  const { data: profile } = await supabase
    .from("profiles")
    .select("gm_title, gm_title_basis, streak_count")
    .eq("id", userId)
    .single();

  const currentTitle = (profile?.gm_title as string) ?? null;
  const currentBasis = (profile?.gm_title_basis as string) ?? null;
  const streak = Number(profile?.streak_count ?? 0);

  // Build new basis from current stats
  const newBasis = buildBasis(stats, streak);

  // Compare: only regenerate if basis has changed
  if (currentTitle && currentBasis === newBasis) {
    return NextResponse.json({ title: currentTitle, reason: "no_change" });
  }

  const changes = getChanges(currentBasis, newBasis);

  // Get all taken titles (excluding this user's current one)
  const { data: allProfiles } = await supabase
    .from("profiles")
    .select("gm_title")
    .not("gm_title", "is", null)
    .neq("id", userId);

  const takenTitles = (allProfiles ?? []).map((p) => p.gm_title as string).filter(Boolean);

  const prompt = buildTitlePrompt(stats, currentTitle, takenTitles, changes);

  const title = await writeRecap(SYSTEM, prompt, "gm-title");

  if (title) {
    const { parsedTitle, parsedReason } = parseGmTitle(title);

    if (parsedTitle && !takenTitles.includes(parsedTitle)) {
      const update: Record<string, unknown> = {
        gm_title: parsedTitle,
        gm_title_basis: newBasis,
        gm_title_updated_at: new Date().toISOString(),
      };
      if (parsedReason) update.gm_title_reason = parsedReason;
      await supabase.from("profiles").update(update).eq("id", userId);
      return NextResponse.json({ title: parsedTitle, reason: parsedReason, changes });
    }
  }

  // If generation failed or produced a duplicate, save the basis anyway
  // so we don't retry on the same stats
  await supabase
    .from("profiles")
    .update({ gm_title_basis: newBasis, gm_title_updated_at: new Date().toISOString() })
    .eq("id", userId);

  return NextResponse.json({ title: currentTitle });
}
