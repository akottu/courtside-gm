"use client";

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

    let cancelled = false;
    const friendIds = friends.map((f) => f.friend_id);
    const allIds = [user.id, ...friendIds];

    void (async () => {
      // Fetch game stats for all friends + self
      const { data } = await supabase.from("games").select("user_id, user_won, user_avg_rating").in("user_id", allIds);

      if (cancelled || !data) {
        setLoading(false);
        return;
      }

      const byUser = new Map<string, { wins: number; losses: number; totalRating: number; count: number }>();
      for (const row of data as { user_id: string; user_won: boolean; user_avg_rating: number }[]) {
        const rec = byUser.get(row.user_id) ?? { wins: 0, losses: 0, totalRating: 0, count: 0 };
        if (row.user_won) rec.wins++;
        else rec.losses++;
        rec.totalRating += Number(row.user_avg_rating ?? 0);
        rec.count++;
        byUser.set(row.user_id, rec);
      }

      const results: FriendStat[] = allIds
        .map((id) => {
          const rec = byUser.get(id);
          const friend = friends.find((f) => f.friend_id === id);
          return {
            userId: id,
            displayName: id === user.id ? "You" : (friend?.display_name ?? "GM"),
            avatarUrl: id === user.id ? null : (friend?.avatar_url ?? null),
            wins: rec?.wins ?? 0,
            losses: rec?.losses ?? 0,
            avgRating: rec && rec.count > 0 ? rec.totalRating / rec.count : 0,
          };
        })
        .filter((s) => s.wins + s.losses > 0)
        .sort((a, b) => b.wins - a.wins || b.avgRating - a.avgRating);

      setStats(results);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
    // friendKey stands in for `friends` (a new array each render) and user?.id for `user`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, friendKey]);

  if (!user || friends.length === 0 || loading || stats.length < 2) return null;

  return (
    <section className="w-full">
      <h2 className="text-sm font-bold uppercase tracking-widest text-brand-400">Friends Leaderboard</h2>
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
                <span className="font-mono font-bold text-brand-400">{s.avgRating.toFixed(1)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
