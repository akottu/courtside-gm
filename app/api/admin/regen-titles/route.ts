import { NextResponse } from "next/server";
import { writeRecap } from "@/lib/recapAI";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 60; // allow up to 60 seconds

/**
 * Admin endpoint: force-regenerate GM nicknames for all players.
 * POST /api/admin/regen-titles
 * Body: { adminEmail: string, onlyMissing?: boolean }
 *
 * Only works for the admin account.
 */

const ADMIN_EMAIL = "akottu@gmail.com";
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
  "- After the nickname, on a NEW LINE, write a single short sentence (under 15 words) explaining why.",
  "  Format: NICKNAME\\nBecause they...",
  "  Example output:",
  "  Heartbreak Kid",
  "  Half their losses come in game 7 — always in it, never finishing.",
].join("\n");

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!url || !serviceKey || !apiKey) {
    return NextResponse.json({ error: "Missing env vars" }, { status: 500 });
  }

  let body: { adminEmail?: string; onlyMissing?: boolean } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Bad body" }, { status: 400 });
  }

  if (body.adminEmail !== ADMIN_EMAIL) {
    return NextResponse.json({ error: "Not admin" }, { status: 403 });
  }

  const supabase = createClient(url, serviceKey);
  const onlyMissing = body.onlyMissing ?? false;

  // Get all users with at least 1 game
  const { data: users } = await supabase
    .from("profiles")
    .select("id, display_name, gm_title")
    .order("created_at", { ascending: true });

  if (!users) {
    return NextResponse.json({ error: "Could not fetch users" }, { status: 500 });
  }

  const results: { user: string; old: string | null; new_title: string | null }[] = [];
  const takenTitles: string[] = ["The Creator"]; // Always reserved

  for (const user of users) {
    // Skip creator
    if (user.id === CREATOR_ID) continue;

    // If onlyMissing, skip users who already have a title
    if (onlyMissing && user.gm_title) {
      takenTitles.push(user.gm_title);
      continue;
    }

    // Get stats for this user
    const { data: statsRows } = await supabase.rpc("get_player_title_stats", {
      p_user_id: user.id,
    });

    if (!statsRows || statsRows.length === 0) continue;
    const stats = statsRows[0] as Record<string, unknown>;
    const games = Number(stats.games ?? 0);
    if (games === 0) continue;

    const winPct = games > 0 ? ((Number(stats.wins ?? 0) / games) * 100).toFixed(0) : "0";
    const prompt = [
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
      `TAKEN (do not use any of these): ${takenTitles.join(", ")}`,
      "",
      "Generate their GM nickname.",
    ].filter(Boolean).join("\n");

    const title = await writeRecap(SYSTEM, prompt, "gm-title");

    if (title) {
      const lines = title.split("\n").map((l) => l.trim()).filter(Boolean);
      const rawTitle = (lines[0] ?? "").replace(/^["']|["'.]$/g, "").trim();
      const rawReason = lines.length > 1 ? lines.slice(1).join(" ").trim() : null;
      const reason = rawReason?.replace(/^still fits:\s*/i, "").trim() || null;

      if (rawTitle && !takenTitles.includes(rawTitle)) {
        const update: Record<string, unknown> = { gm_title: rawTitle };
        if (reason) update.gm_title_reason = reason;
        await supabase.from("profiles").update(update).eq("id", user.id);

        takenTitles.push(rawTitle);
        results.push({ user: String(user.display_name), old: user.gm_title, new_title: rawTitle });
      } else {
        results.push({ user: String(user.display_name), old: user.gm_title, new_title: null });
      }
    } else {
      results.push({ user: String(user.display_name), old: user.gm_title, new_title: null });
    }
  }

  return NextResponse.json({ updated: results.filter((r) => r.new_title).length, results });
}
