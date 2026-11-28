import "server-only";
import type { CardData } from "./card";
import { getAdminClient } from "@/server/supabaseAdmin";
import type { GroupState, GroupResults } from "@/domain/pvp/groupDraft";
import type { DraftState } from "@/domain/draft/draft";

/**
 * The preview for a match or group link, read with the server key so it
 * works for private invites too. Only names, the pool and the score go in
 * the image; nothing a link-holder couldn't see by opening the page.
 */
export async function matchCard(id: string): Promise<CardData> {
  const db = getAdminClient();
  if (!db || !/^[0-9a-f-]{36}$/i.test(id)) return { kind: "default" };
  const { data: m } = await db
    .from("matches")
    .select("status, category, format, host_name, guest_name, host_id, winner_id, series_result:series, state")
    .eq("id", id)
    .maybeSingle();
  if (!m) return { kind: "default" };
  if (m.status === "waiting") {
    return { kind: "invite", host: m.host_name, category: m.category, format: m.format, live: m.format === "live" };
  }
  if (m.status === "done" && m.state) {
    const state = m.state as DraftState;
    const series = m.series_result as { userWins: number; cpuWins: number } | null;
    const hostWon = m.winner_id === m.host_id;
    const roster = hostWon ? state.userRoster : state.cpuRoster;
    const hi = series ? Math.max(series.userWins, series.cpuWins) : 4;
    const lo = series ? Math.min(series.userWins, series.cpuWins) : 0;
    return {
      kind: "duel-final",
      winner: (hostWon ? m.host_name : m.guest_name) ?? "GM",
      loser: (hostWon ? m.guest_name : m.host_name) ?? "GM",
      score: `${hi}-${lo}`,
      category: m.category,
      lineup: roster.flatMap((e) => (e ? [e.player.id] : [])),
    };
  }
  return { kind: "default" };
}

export async function groupCard(id: string): Promise<CardData> {
  const db = getAdminClient();
  if (!db || !/^[0-9a-f-]{36}$/i.test(id)) return { kind: "default" };
  const { data: g } = await db
    .from("group_matches")
    .select("status, category, size, pace, host_name, state, results")
    .eq("id", id)
    .maybeSingle();
  if (!g) return { kind: "default" };
  if (g.status === "waiting") {
    const { count } = await db
      .from("group_members")
      .select("user_id", { count: "exact", head: true })
      .eq("match_id", id);
    return {
      kind: "invite",
      host: g.host_name,
      category: g.category,
      format: "sealed",
      size: g.size,
      filled: count ?? 1,
      live: g.pace === "live",
    };
  }
  if (g.status === "done" && g.state && g.results) {
    const state = g.state as GroupState;
    const results = g.results as GroupResults;
    const champ = state.seats[results.champion];
    return {
      kind: "group-final",
      place: 1,
      size: state.seats.length,
      category: g.category,
      who: champ.name,
      lineup: champ.roster.flatMap((e) => (e ? [e.player.id] : [])),
    };
  }
  return { kind: "default" };
}

export function inviteTitle(card: CardData): string {
  if (card.kind === "invite") {
    return card.size
      ? `${card.host} wants you in a ${card.size}-GM draft`
      : `${card.host} challenged you on Courtside GM`;
  }
  if (card.kind === "duel-final") return `${card.winner} beat ${card.loser} ${card.score}`;
  if (card.kind === "group-final" && card.who) return `${card.who} won a ${card.size}-GM draft`;
  return "Courtside GM";
}
