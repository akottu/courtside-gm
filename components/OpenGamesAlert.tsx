"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

export default function OpenGamesAlert() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    (async () => {
      const uid = user?.id;

      // Get ALL open 1v1 matches and groups in one go
      const [{ data: matches }, { data: groups }] = await Promise.all([
        supabase.from("matches").select("id, host_id").eq("status", "waiting"),
        supabase.from("group_matches").select("id, host_id").eq("status", "waiting"),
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
          // Also add groups the user hosts
          joinableGroups.forEach((g) => {
            if (String(g.host_id) === uid) myIds.add(String(g.id));
          });

          joinableGroups = joinableGroups.filter((g) => !myIds.has(String(g.id)));
        }
      }

      // Debug: log what we found
      console.log("[OpenGamesAlert]", {
        uid,
        allMatches: (matches ?? []).map((m) => ({ id: m.id, host: m.host_id })),
        allGroups: (groups ?? []).map((g) => ({ id: g.id, host: g.host_id })),
        joinableMatches: joinableMatches.map((m) => ({ id: m.id, host: m.host_id })),
        joinableGroups: joinableGroups.map((g) => ({ id: g.id, host: g.host_id })),
      });
      if (!cancelled) setCount(joinableMatches.length + joinableGroups.length);
    })();

    return () => { cancelled = true; };
  }, [user]);

  if (count === 0) return null;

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
