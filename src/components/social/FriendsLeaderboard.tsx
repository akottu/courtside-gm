"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useEffect, useState } from "react";
import RowHeader from "@/components/ui/RowHeader";
import GmLabel from "@/components/ui/GmLabel";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { useFriends } from "@/hooks/useFriends";
import { useAuth } from "@/hooks/AuthContext";
import { supabase } from "@/data/supabase";
import PrizeLine from "@/components/progression/PrizeLine";

interface FriendStat {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  wins: number;
  losses: number;
  avgRating: number;
}

/** How long a loaded board is reused before it's fetched again. */
const FRESH_MS = 10 * 60_000;

/**
 * The board per (viewer, friends) key, shared across mounts: the request in
 * flight or its result. A re-render or remount reuses it instead of downloading
 * every friend's games again (a loop here once ran this query ~500K times and
 * pushed Supabase over its egress quota).
 */
const boardCache = new Map<string, { at: number; board: Promise<FriendStat[] | null> }>();

/** Every friend's wins, losses and average team rating, best first. Null when the read failed. */
async function loadBoard(
  userId: string,
  friends: { friend_id: string; display_name: string; avatar_url: string | null }[],
): Promise<FriendStat[] | null> {
  if (!supabase) return null;
  const allIds = [userId, ...friends.map((f) => f.friend_id)];
  const { data } = await supabase.from("games").select("user_id, user_won, user_avg_rating").in("user_id", allIds);
  if (!data) return null;

  const byUser = new Map<string, { wins: number; losses: number; totalRating: number; count: number }>();
  for (const row of data as { user_id: string; user_won: boolean; user_avg_rating: number }[]) {
    const rec = byUser.get(row.user_id) ?? { wins: 0, losses: 0, totalRating: 0, count: 0 };
    if (row.user_won) rec.wins++;
    else rec.losses++;
    rec.totalRating += Number(row.user_avg_rating ?? 0);
    rec.count++;
    byUser.set(row.user_id, rec);
  }

  return allIds
    .map((id) => {
      const rec = byUser.get(id);
      const friend = friends.find((f) => f.friend_id === id);
      return {
        userId: id,
        displayName: id === userId ? "You" : (friend?.display_name ?? "GM"),
        avatarUrl: id === userId ? null : (friend?.avatar_url ?? null),
        wins: rec?.wins ?? 0,
        losses: rec?.losses ?? 0,
        avgRating: rec && rec.count > 0 ? rec.totalRating / rec.count : 0,
      };
    })
    .filter((s) => s.wins + s.losses > 0)
    .sort((a, b) => b.wins - a.wins || b.avgRating - a.avgRating);
}

/**
 * Compact leaderboard comparing the user against their friends.
 * Shows on the own profile page.
 */
export default function FriendsLeaderboard() {
  const { user } = useAuth();
  const { friends } = useFriends();
  const [stats, setStats] = useState<FriendStat[]>([]);
  const [loading, setLoading] = useState(true);

  // Keyed on who's in the list, not the list object, so it loads once per change.
  const friendKey = friends.map((f) => f.friend_id).join(",");
  useEffect(() => {
    if (!supabase || !user || friends.length === 0) {
      setLoading(false);
      return;
    }

    const cacheKey = `${user.id}|${friendKey}`;
    let entry = boardCache.get(cacheKey);
    if (!entry || Date.now() - entry.at > FRESH_MS) {
      const board = loadBoard(user.id, friends);
      entry = { at: Date.now(), board };
      boardCache.set(cacheKey, entry);
      // A failed read isn't kept: the next visit tries again.
      void board.then((stats) => {
        if (stats === null && boardCache.get(cacheKey)?.board === board) boardCache.delete(cacheKey);
      });
    }

    let cancelled = false;
    void entry.board.then((stats) => {
      if (cancelled) return;
      if (stats) setStats(stats);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
    // friendKey stands in for `friends` (a new array each render) and user?.id for `user`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, friendKey]);

  if (!user || friends.length === 0 || loading || stats.length < 2) return null;

  return (
    <section className="w-full">
      <Eyebrow as="h2" size="lg" className="text-brand-400">
        Friends Leaderboard
      </Eyebrow>
      <PrizeLine note="Just bragging rights between you and your friends." className="mb-2 mt-1" />
      <div className="space-y-1.5">
        {stats.map((s, i) => {
          const isMe = s.userId === user.id;
          return (
            <div
              key={s.userId}
              className={`relative flex items-center gap-3 overflow-hidden rounded-xl border px-3 py-2 ${
                isMe ? "border-brand-500/30 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/50"
              }`}
            >
              <RowHeader style={s.avatarUrl} />
              <span className="relative w-5 text-center text-xs font-bold text-neutral-500">{i + 1}</span>
              {isMe ? (
                <span className="relative text-sm font-bold text-brand-400">You</span>
              ) : (
                <Link href={`/profile/${s.userId}`} className="relative flex min-w-0 items-center gap-2">
                  <Avatar name={s.displayName} url={s.avatarUrl} size={24} />
                  <GmLabel name={s.displayName} style={s.avatarUrl} className="text-sm font-bold text-white" />
                </Link>
              )}
              <div className="ml-auto flex items-center gap-3 text-xs">
                <span className="text-emerald-400 font-semibold">{s.wins}W</span>
                <span className="text-neutral-500">{s.losses}L</span>
                <span className="font-power font-bold text-brand-400">{s.avgRating.toFixed(1)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
