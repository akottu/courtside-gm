"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { useAuth } from "@/hooks/AuthContext";
import { supabase } from "@/data/supabase";
import { RATING_BOARDS } from "@/domain/modes/modes";
import Coins from "@/components/ui/Coins";
import PrizeLine from "./PrizeLine";
import {
  activeSince,
  hourlyCoins,
  hourlyPrizes,
  RATING_BOARD_RULE,
  RATING_PAY_PLACES,
  ratingBoard,
  type RatingStanding,
} from "@/domain/progression/ratingPay";

interface RatingRow {
  user_id: string;
  rating: number;
  wins: number;
  losses: number;
  display_name: string;
  avatar_url: string | null;
}

// One tab per rated mode, group modes included: how a game was played (async, live, sealed) doesn't matter.
// Who makes the board, and what each place earns an hour, is src/domain/progression/ratingPay.

const FORMATS = RATING_BOARDS.map((m) => ({ key: m.id, label: m.short }));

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
      // The mode's board: enough games, played lately, best first (the same rule pays the hourly coins).
      const { data } = await supabase
        .from("ratings")
        .select("user_id, format, rating, wins, losses, updated_at")
        .eq("format", tab)
        .gte("updated_at", activeSince(new Date()).toISOString())
        .order("rating", { ascending: false })
        .limit(200);

      if (cancelled || !data) return;

      const qualified = ratingBoard(data as RatingStanding[], tab, new Date());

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
          })),
        );
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tab]);

  if (!user) return null;

  return (
    <div className="w-full rounded-[18px] border border-neutral-800 bg-surface p-4 sm:p-[18px]">
      <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Top rated</h2>
      <p className="mt-1 text-xs text-neutral-400">
        The top {RATING_PAY_PLACES} in each mode earn coins every hour they hold their spot. Standard pays the most.
      </p>

      {/* Tabs */}
      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Mode">
        {FORMATS.map((f) => (
          <button
            key={f.key}
            onClick={() => setTab(f.key)}
            role="tab"
            aria-selected={tab === f.key}
            className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition ${
              tab === f.key
                ? "border-teal-400 bg-teal-400/10 text-teal-200"
                : "border-neutral-800 text-neutral-400 hover:text-white"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <PrizeLine
        prizes={hourlyPrizes(tab)}
        per="hr"
        when="every hour"
        note={
          hourlyPrizes(tab).length > 0
            ? RATING_BOARD_RULE
            : "This mode's hourly coins go by its titles board on the modes page, not by rating."
        }
        className="mt-3"
      />

      {/* Leaderboard */}
      <div className="mt-3 space-y-1.5">
        {loading ? (
          <div className="h-20 animate-pulse rounded-lg bg-neutral-900/70" />
        ) : rows.length === 0 ? (
          <p className="py-3 text-center text-xs text-neutral-400">No one on this board yet.</p>
        ) : (
          [
            <div
              key="head"
              className="flex items-center gap-2.5 px-1 -mx-1 text-3xs font-bold uppercase tracking-wider text-neutral-500"
            >
              <span className="w-5 shrink-0" />
              <span className="w-6 shrink-0" />
              <span className="flex-1">GM</span>
              <span className="w-16 text-right">Coins</span>
              <span className="w-12 text-right">Rating</span>
            </div>,
            ...rows.map((r, i) => {
              const isMe = r.user_id === user?.id;
              return (
                <Link
                  key={r.user_id}
                  href={`/profile/${r.user_id}`}
                  className={`flex min-h-10 items-center gap-2.5 rounded-lg px-1 -mx-1 transition hover:bg-neutral-800/50 ${
                    isMe ? "bg-brand-500/5" : ""
                  }`}
                >
                  <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">{i + 1}</span>
                  <Avatar name={r.display_name} url={r.avatar_url} size={24} />
                  <div className="min-w-0 flex-1 text-sm">
                    <span className={`font-bold ${isMe ? "text-brand-400" : "text-neutral-200"}`}>
                      {r.display_name}
                      {isMe && <span className="ml-1 text-4xs text-brand-400/60">you</span>}
                    </span>
                  </div>
                  <span className="w-16 text-right text-xs">
                    {hourlyCoins(tab, i + 1) > 0 ? (
                      <Coins amount={hourlyCoins(tab, i + 1)} per="hr" />
                    ) : (
                      <span className="text-neutral-600">–</span>
                    )}
                  </span>
                  <span className="w-12 text-right font-mono text-sm font-bold text-teal-300">{r.rating}</span>
                </Link>
              );
            }),
          ]
        )}
      </div>
    </div>
  );
}
