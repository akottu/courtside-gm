"use client";

import { IconText } from "@/components/ui/Icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { useAuth } from "@/hooks/AuthContext";
import { supabase } from "@/data/supabase";
import { categoryName } from "@/domain/simulation/stats";
import { dailyTheme } from "@/domain/progression/dailyThemes";

interface RecentGame {
  id: string;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  category: string;
  series_result: string;
  user_won: boolean;
  mode: string;
  opponent_name: string | null;
  played_at: string;
  challenge_week: string | null;
}

/** A display-ready activity row — a CPU game, merged PvP match, or group game. */
interface ActivityRow {
  id: string;
  kind: "cpu" | "pvp" | "group";
  // Left side (host/player)
  leftId: string;
  leftName: string;
  leftAvatar: string | null;
  leftScore: number;
  leftWon: boolean;
  // Right side (CPU/opponent) — not used for group
  rightName: string;
  rightScore: number;
  category: string;
  played_at: string;
  /** Display label: "CPU", "Async", "Live" */
  modeLabel?: string;
  /** "Daily Draft", "Weekly Challenge", or pool name */
  gameTypeLabel: string;
  // Group-specific
  groupSize?: number;
  groupLink?: string;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

/**
 * Recent activity feed — only shown to logged-in users.
 * PvP games are merged into one line (winner score loser).
 * CPU games show "player score CPU".
 */
export default function ActivityFeed() {
  const { user } = useAuth();
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;

    void (async () => {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from("games")
        .select(
          "id, user_id, category, series_result, user_won, mode, opponent_name, played_at, challenge_week, profiles!inner(display_name, avatar_url)",
        )
        .gte("played_at", sevenDaysAgo)
        .order("played_at", { ascending: false })
        .limit(100);

      if (cancelled || !data) return;

      const parsed: RecentGame[] = (data as unknown[]).map((row: unknown) => {
        const r = row as Record<string, unknown>;
        const profile = r.profiles as Record<string, unknown> | null;
        return {
          id: r.id as string,
          user_id: r.user_id as string,
          display_name: (profile?.display_name as string) ?? "GM",
          avatar_url: (profile?.avatar_url as string) ?? null,
          category: r.category as string,
          series_result: r.series_result as string,
          user_won: Boolean(r.user_won),
          mode: (r.mode as string) ?? "cpu",
          opponent_name: (r.opponent_name as string) ?? null,
          played_at: r.played_at as string,
          challenge_week: (r.challenge_week as string) ?? null,
        };
      });

      // Get today's daily theme for labeling
      let todaysDailyId: string | null = null;
      try {
        todaysDailyId = dailyTheme()?.theme.id ?? null;
      } catch {
        /* */
      }

      function gameTypeLabel(g: RecentGame): string {
        if (g.challenge_week) return "Weekly Challenge";
        if (todaysDailyId && g.category === todaysDailyId && g.mode === "cpu") return "Daily Draft";
        return categoryName(g.category);
      }

      function modeLabel(g: RecentGame): string {
        if (g.mode === "pvp_live") return "Live";
        if (g.mode === "pvp_async") return "Async";
        if (g.mode === "blacktop") return "Blacktop";
        if (g.mode === "full-gm") return "Full GM";
        if (g.mode === "gauntlet") return "Gauntlet";
        if (g.mode === "cinderella") return "Cinderella";
        if (g.mode === "survivor") return "Survivor";
        if (g.mode === "playoff-run") return "Playoff Run";
        if (g.mode === "career") return "Story Mode";
        if (g.mode === "mystery") return "Mystery";
        if (g.mode === "deficit") return "Deficit";
        if (g.mode === "nomination") return "Nomination";
        if (g.mode === "sunk-cost") return "Sunk Cost";
        if (g.mode === "xfactor") return "X-Factor";
        if (g.mode === "second-price") return "Second Price";
        if (g.mode === "open-book") return "Open Book";
        if (g.mode === "give-and-take") return "Give and Take";
        if (g.mode === "locker-room") return "Locker Room";
        if (g.mode === "luxury-tax") return "Luxury Tax";
        if (g.mode === "steal") return "Steal";
        if (g.mode === "bidding-war") return "Bidding War";
        if (g.mode === "sealed-list") return "Sealed List";
        if (g.mode === "read-the-room") return "Read the Room";
        if (g.mode === "tag-team") return "Tag Team";
        if (g.mode === "package-deal") return "Package Deal";
        if (g.mode === "falling-price") return "Falling Price";
        if (g.mode === "downhill") return "Downhill";
        if (g.mode === "one-man-show") return "One-Man Show";
        if (g.mode === "snake-draft") return "Snake Draft";
        if (g.mode === "mulligan") return "Mulligan";
        if (g.mode === "cut-and-choose") return "You Cut, I Choose";
        if (g.mode === "franchise-tag") return "Franchise Tag";
        if (g.mode === "pick-auction") return "Pick Auction";
        if (g.mode === "stock-market") return "Stock Market";
        return "Standard";
      }

      // Merge PvP pairs and build display rows.
      // For PvP, the first row we see for a match is the "host" (created first).
      // For CPU, the player is always on the left.
      const merged: ActivityRow[] = [];
      const usedIds = new Set<string>();

      for (const g of parsed) {
        if (usedIds.has(g.id)) continue;
        const [w, l] = g.series_result.split("-").map(Number);
        const isPvp = (g.mode === "pvp_async" || g.mode === "pvp_live") && Boolean(g.opponent_name);

        if (isPvp) {
          // Find both rows for this match to get host (first created) and guest
          const matchRows = parsed.filter(
            (p) =>
              p.opponent_name === g.display_name ||
              (p.display_name === g.display_name && p.opponent_name === g.opponent_name),
          );
          // The earliest played_at is the host's row
          const hostRow =
            matchRows.length > 1 ? matchRows.sort((a, b) => a.played_at.localeCompare(b.played_at))[0] : g;
          const hostWins = hostRow.user_won ? w : l;
          const guestWins = hostRow.user_won ? l : w;

          // Mark all rows for this match as used
          for (const mr of matchRows) usedIds.add(mr.id);
          usedIds.add(g.id);

          merged.push({
            id: hostRow.id,
            kind: "pvp",
            leftId: hostRow.user_id,
            leftName: hostRow.display_name,
            leftAvatar: hostRow.avatar_url,
            leftScore: hostWins,
            leftWon: hostRow.user_won,
            rightName: hostRow.opponent_name ?? "Opponent",
            rightScore: guestWins,
            category: hostRow.category,
            played_at: hostRow.played_at,
            modeLabel: modeLabel(hostRow),
            gameTypeLabel: categoryName(hostRow.category),
          });
        } else {
          // CPU game — player always on left
          usedIds.add(g.id);
          const playerWins = g.user_won ? w : l;
          const cpuWins = g.user_won ? l : w;
          merged.push({
            id: g.id,
            kind: "cpu",
            leftId: g.user_id,
            leftName: g.display_name,
            leftAvatar: g.avatar_url,
            leftScore: playerWins,
            leftWon: g.user_won,
            rightName: "CPU",
            rightScore: cpuWins,
            category: g.category,
            played_at: g.played_at,
            modeLabel: modeLabel(g),
            gameTypeLabel: gameTypeLabel(g),
          });
        }
        if (merged.length >= 25) break;
      }

      // Also fetch recent group games
      const { data: groupData } = await supabase
        .from("group_matches")
        .select(
          "id, host_id, category, size, status, created_at, profiles!group_matches_host_id_fkey(display_name, avatar_url)",
        )
        .eq("status", "done")
        .gte("created_at", sevenDaysAgo)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!cancelled && groupData) {
        for (const g of groupData as unknown[]) {
          const r = g as Record<string, unknown>;
          const profile = r.profiles as Record<string, unknown> | null;
          merged.push({
            id: r.id as string,
            kind: "group",
            leftId: r.host_id as string,
            leftName: (profile?.display_name as string) ?? "GM",
            leftAvatar: (profile?.avatar_url as string) ?? null,
            leftScore: 0,
            leftWon: true,
            rightName: "",
            rightScore: 0,
            category: r.category as string,
            played_at: r.created_at as string,
            gameTypeLabel: categoryName(r.category as string),
            groupSize: (r.size as number) ?? 0,
            groupLink: `/group/${r.id as string}`,
          });
        }
      }

      // Sort all rows by played_at descending and take top 25
      merged.sort((a, b) => b.played_at.localeCompare(a.played_at));
      setRows(merged.slice(0, 50));
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!user || rows.length === 0) return null;

  const visible = expanded ? rows : rows.slice(0, 5);

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <p className="text-3xs font-bold uppercase tracking-widest text-neutral-500">Recent Games</p>
      <div className="mt-2 space-y-2">
        {visible.map((r) => {
          if (r.kind === "group") {
            return (
              <Link
                key={r.id}
                href={r.groupLink ?? `/group/${r.id}`}
                className="flex items-center gap-2.5 rounded-lg px-1 -mx-1 transition hover:bg-neutral-800/50"
              >
                <Avatar name={r.leftName} url={r.leftAvatar} size={24} />
                <div className="min-w-0 flex-1 text-xs">
                  <span className="font-bold text-neutral-200">{r.leftName}</span>
                  <span className="text-neutral-500"> hosted a </span>
                  <span className="font-semibold text-brand-400">{r.groupSize}-GM game</span>
                  <span className="text-neutral-600"> · {r.gameTypeLabel}</span>
                </div>
                <span className="whitespace-nowrap text-3xs text-neutral-600">{timeAgo(r.played_at)}</span>
              </Link>
            );
          }
          const leftWon = r.leftScore > r.rightScore;
          return (
            <Link
              key={r.id}
              href={`/game/${r.id}`}
              className="flex items-center gap-2.5 rounded-lg px-1 -mx-1 transition hover:bg-neutral-800/50"
            >
              <Avatar name={r.leftName} url={r.leftAvatar} size={24} />
              <div className="min-w-0 flex-1 text-xs">
                <span className="font-bold text-neutral-200">{r.leftName}</span>
                <span className={`font-semibold ${leftWon ? "text-emerald-400" : "text-red-400"}`}>
                  {" "}
                  {r.leftScore}-{r.rightScore}{" "}
                </span>
                <span className={r.kind === "pvp" ? "font-bold text-neutral-300" : "text-neutral-500"}>
                  {r.rightName}
                </span>
                <span className="text-neutral-600">
                  {" "}
                  · {r.gameTypeLabel}
                  {r.modeLabel && <> · {r.modeLabel}</>}
                </span>
              </div>
              <span className="whitespace-nowrap text-3xs text-neutral-600">{timeAgo(r.played_at)}</span>
            </Link>
          );
        })}
      </div>
      {rows.length > 5 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-2 w-full text-center text-2xs font-semibold text-neutral-500 hover:text-neutral-300 transition"
        >
          <IconText text={expanded ? "Show less ▲" : `Show all ${rows.length} ▼`} />
        </button>
      )}
    </div>
  );
}
