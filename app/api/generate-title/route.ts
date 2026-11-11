import { NextResponse } from "next/server";
import { writeRecap } from "@/lib/recapAI";
import { parseGmTitle } from "@/lib/parseGmTitle";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

// The Creator's account — never regenerate their title.
const CREATOR_ID = "2cf5de8c-443a-4074-9270-f2be934cd6a4";

// Minimum minutes between nickname regenerations.
// After a game ends, we only regen if 30+ min have passed since the last regen.
// This means the nickname updates once per "session" — after their last game,
// not during a flurry of games.
const COOLDOWN_MINUTES = 30;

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
  "- IMPORTANT: If they already have a nickname and it still fits, KEEP IT. Only change it when their",
  "  playstyle has clearly evolved — e.g. they went from losing to dominant, or developed a new pattern.",
  "  A good nickname that still fits is better than a new one for the sake of change.",
  "- After the nickname, on a NEW LINE, write a single short sentence (under 15 words) explaining why.",
  "  Format: NICKNAME\\nBecause they...",
  "  Example output:",
  "  Heartbreak Kid",
  "  Half their losses come in game 7 — always in it, never finishing.",
].join("\n");

function buildTitlePrompt(
  stats: {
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
  },
  currentTitle: string | null,
  takenTitles: string[]
): string {
  const winPct = stats.games > 0 ? ((stats.wins / stats.games) * 100).toFixed(0) : "0";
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
    "",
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

  const stats = statsRows[0] as Record<string, unknown>;
  const games = Number(stats.games ?? 0);

  if (games === 0) {
    return NextResponse.json({ title: null });
  }

  // Get current profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("gm_title, gm_title_updated_at")
    .eq("id", userId)
    .single();

  const currentTitle = (profile?.gm_title as string) ?? null;
  const lastUpdated = profile?.gm_title_updated_at
    ? new Date(profile.gm_title_updated_at as string)
    : null;

  // Decide whether to regenerate:
  // - Always if no title yet (first game)
  // - Otherwise, only if 30+ minutes have passed since last regen
  if (currentTitle && lastUpdated) {
    const minutesSince = (Date.now() - lastUpdated.getTime()) / 60_000;
    if (minutesSince < COOLDOWN_MINUTES) {
      return NextResponse.json({ title: currentTitle });
    }
  }

  // Get all taken titles (excluding this user's current one)
  const { data: allProfiles } = await supabase
    .from("profiles")
    .select("gm_title")
    .not("gm_title", "is", null)
    .neq("id", userId);

  const takenTitles = (allProfiles ?? [])
    .map((p) => p.gm_title as string)
    .filter(Boolean);

  const prompt = buildTitlePrompt(
    {
      display_name: String(stats.display_name),
      games,
      wins: Number(stats.wins ?? 0),
      losses: Number(stats.losses ?? 0),
      avg_rating: Number(stats.avg_rating ?? 0),
      sweeps: Number(stats.sweeps ?? 0),
      comebacks: Number(stats.comebacks ?? 0),
      heartbreakers: Number(stats.heartbreakers ?? 0),
      fav_pool: String(stats.fav_pool ?? "unknown"),
      best_team: Number(stats.best_team ?? 0),
      worst_winning_team: stats.worst_winning_team ? Number(stats.worst_winning_team) : null,
    },
    currentTitle,
    takenTitles
  );

  const title = await writeRecap(SYSTEM, prompt, "gm-title");

  if (title) {
    const { parsedTitle, parsedReason } = parseGmTitle(title);

    if (parsedTitle && !takenTitles.includes(parsedTitle)) {
      const update: Record<string, unknown> = {
        gm_title: parsedTitle,
        gm_title_updated_at: new Date().toISOString(),
      };
      if (parsedReason) update.gm_title_reason = parsedReason;
      await supabase.from("profiles").update(update).eq("id", userId);
      return NextResponse.json({ title: parsedTitle, reason: parsedReason });
    }
  }

  // If generation failed or produced a duplicate, keep the current title
  // but still update the timestamp so we don't retry immediately
  if (currentTitle) {
    await supabase
      .from("profiles")
      .update({ gm_title_updated_at: new Date().toISOString() })
      .eq("id", userId);
  }

  return NextResponse.json({ title: currentTitle });
}
