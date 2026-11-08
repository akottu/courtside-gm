import { NextResponse } from "next/server";
import { writeRecap } from "@/lib/recapAI";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

// The Creator's account — never regenerate their title.
const CREATOR_ID = "2cf5de8c-443a-4074-9270-f2be934cd6a4";

const SYSTEM = [
  "You generate short GM titles for players of a basketball drafting game called Courtside GM.",
  "A title is 1-3 words that captures their playstyle, personality, or reputation based on their stats.",
  "",
  "Rules:",
  "- Output ONLY the title text, nothing else. No quotes, no explanation.",
  "- 1-3 words maximum. Can start with 'The' or not.",
  "- Make it sound like a basketball nickname or scouting report label.",
  "- Be creative and unique. Avoid generic titles like 'Winner' or 'Player'.",
  "- The title should reflect their actual play pattern, not just their record.",
  "- Examples of good titles: 'The Ironman', 'Heartbreak Kid', 'Ice Veins', 'Budget Assassin',",
  "  'The Architect', 'Cold Blooded', 'Dynasty Builder', 'The Economist', 'Underdog King'.",
].join("\n");

function buildTitlePrompt(stats: {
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
}): string {
  const winPct = stats.games > 0 ? ((stats.wins / stats.games) * 100).toFixed(0) : "0";
  return [
    `GM: ${stats.display_name}`,
    `Record: ${stats.wins}-${stats.losses} (${stats.games} games, ${winPct}% win rate)`,
    `Average team rating: ${stats.avg_rating}`,
    `Sweeps (4-0 wins): ${stats.sweeps}`,
    `Comebacks (4-3 wins): ${stats.comebacks}`,
    `Heartbreakers (3-4 losses): ${stats.heartbreakers}`,
    `Favorite pool: ${stats.fav_pool}`,
    `Best team ever: ${stats.best_team}`,
    stats.worst_winning_team ? `Worst team they still won with: ${stats.worst_winning_team}` : "",
    "",
    "Generate their GM title.",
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

  const stats = statsRows[0];

  // Need at least 1 game to get a title
  if (!stats.games || stats.games === 0) {
    return NextResponse.json({ title: null });
  }

  const prompt = buildTitlePrompt(stats);
  const title = await writeRecap(SYSTEM, prompt, "gm-title");

  if (title) {
    // Save to profile
    await supabase
      .from("profiles")
      .update({ gm_title: title })
      .eq("id", userId);
  }

  return NextResponse.json({ title });
}
