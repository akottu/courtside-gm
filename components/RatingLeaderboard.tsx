"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { GAME_MODES } from "@/lib/modes";

interface RatingRow {
  user_id: string;
  rating: number;
  wins: number;
  losses: number;
  display_name: string;
  avatar_url: string | null;
}

// One tab per rated mode: how a game was played (async, live, sealed) doesn't matter.
const FORMATS = GAME_MODES.filter((m) => m.available).map((m) => ({ key: m.id, label: m.name }));

/** Top GMs by rating, with a tab for each rated game mode. */
export default function RatingLeaderboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState<string>("standard");
  const [rows, setRows] = useState<RatingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    setLoading(true);

    void (async () => {
      // Get top 5 by rating for this format, minimum 3 games played
      const { data } = await supabase
        .from("ratings")
        .select("user_id, rating, wins, losses")
        .eq("format", tab)
        .order("rating", { ascending: false })
        .limit(50);

      if (cancelled || !data) return;

      // Filter to players with at least 3 games, then take top 10
      const qualified = (data as { user_id: string; rating: number; wins: number; losses: number }[])
        .filter((r) => r.wins + r.losses >= 3)
        .slice(0, 10);

      if (qualified.length === 0) {
        setRows([]);
        setLoading(false);
        return;
      }

      // Fetch profiles for these users
      const userIds = qualified.map((r) => r.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", userIds);

      const profileMap = new Map<string, { display_name: string; avatar_url: string | null }>();
      for (const p of profiles ?? []) {
        profileMap.set(p.id as string, {
          display_name: (p.display_name as string) ?? "GM",
          avatar_url: (p.avatar_url as string) ?? null,
        });
      }

      if (!cancelled) {
        setRows(
          qualified.map((r) => ({
            ...r,
            display_name: profileMap.get(r.user_id)?.display_name ?? "GM",
            avatar_url: profileMap.get(r.user_id)?.avatar_url ?? null,
          }))
        );
        setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [tab]);

  if (!user) return null;

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">Top Rated GMs</p>

      {/* Tabs */}
      <div className="mt-2 flex gap-1 rounded-lg bg-neutral-900 p-0.5">
        {FORMATS.map((f) => (
          <button
            key={f.key}
            onClick={() => setTab(f.key)}
            className={`flex-1 rounded-md py-1.5 text-center text-[10px] font-semibold transition ${
              tab === f.key
                ? "bg-amber-500 text-black"
                : "text-neutral-500 hover:text-white"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Leaderboard */}
      <div className="mt-2 space-y-1.5">
        {loading ? (
          <div className="h-20 animate-pulse rounded-lg bg-neutral-900/70" />
        ) : rows.length === 0 ? (
          <p className="py-3 text-center text-[10px] text-neutral-600">
            No rated players yet (min 3 games)
          </p>
        ) : (
          rows.map((r, i) => {
            const isMe = r.user_id === user?.id;
            return (
              <Link
                key={r.user_id}
                href={`/profile/${r.user_id}`}
                className={`flex items-center gap-2.5 rounded-lg px-1 -mx-1 transition hover:bg-neutral-800/50 ${
                  isMe ? "bg-amber-500/5" : ""
                }`}
              >
                <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">
                  {i + 1}
                </span>
                <Avatar name={r.display_name} url={r.avatar_url} size={24} />
                <div className="min-w-0 flex-1 text-xs">
                  <span className={`font-bold ${isMe ? "text-amber-400" : "text-neutral-200"}`}>
                    {r.display_name}
                    {isMe && <span className="ml-1 text-[9px] text-amber-400/60">you</span>}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-amber-400">{r.rating}</span>
                <span className="w-10 text-right text-[10px] text-neutral-500">
                  {r.wins}-{r.losses}
                </span>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
