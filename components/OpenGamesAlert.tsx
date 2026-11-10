"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { ASYNC_LOBBY_MS } from "@/lib/pvp";
import { supabase } from "@/lib/supabase";

export default function OpenGamesAlert() {
  const { user, loading: authLoading } = useAuth();
  const [count, setCount] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Wait for auth to load before querying so we filter correctly
    if (!supabase || authLoading) return;
    let cancelled = false;

    (async () => {
      const uid = user?.id;

      // Use same filters as the online page: public + within lobby time window
      const since = new Date(Date.now() - ASYNC_LOBBY_MS).toISOString();
      const [{ data: matches }, { data: groups }] = await Promise.all([
        supabase.from("matches").select("id, host_id").eq("status", "waiting").eq("visibility", "public").gte("created_at", since),
        supabase.from("group_matches").select("id, host_id").eq("status", "waiting").eq("visibility", "public").gte("created_at", since),
      ]);

      let joinableMatches = matches ?? [];
      let joinableGroups = groups ?? [];

      if (uid) {
        // Exclude 1v1 matches the user created
        joinableMatches = joinableMatches.filter((m) => String(m.host_id) !== uid);

        // For groups, exclude ones the user created OR joined
        if (joinableGroups.length > 0) {
          const { data: memberships } = await supabase
            .from("group_members")
            .select("match_id")
            .eq("user_id", uid);

          const myIds = new Set<string>();
          (memberships ?? []).forEach((m) => myIds.add(String(m.match_id)));
          joinableGroups.forEach((g) => {
            if (String(g.host_id) === uid) myIds.add(String(g.id));
          });
          joinableGroups = joinableGroups.filter((g) => !myIds.has(String(g.id)));
        }
      }

      if (!cancelled) {
        setCount(joinableMatches.length + joinableGroups.length);
        setReady(true);
      }
    })();

    return () => { cancelled = true; };
  }, [user, authLoading]);

  if (!ready || count === 0) return null;

  return (
    <Link
      href="/play/online"
      className="flex w-full items-center justify-between rounded-xl border border-green-500/30 bg-green-500/5 px-4 py-3 transition hover:bg-green-500/10"
    >
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
        </span>
        <span className="text-sm font-bold text-white">
          {count} open game{count !== 1 ? "s" : ""} waiting
        </span>
      </div>
      <span className="text-xs font-semibold text-green-400">Join &rarr;</span>
    </Link>
  );
}
