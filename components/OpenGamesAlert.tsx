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
      let total = 0;

      // Count 1v1 matches waiting — exclude ones the user created
      const matchQuery = supabase
        .from("matches")
        .select("id", { count: "exact", head: true })
        .eq("status", "waiting");
      if (user) matchQuery.neq("host_id", user.id);
      const { count: matchCount } = await matchQuery;
      total += matchCount ?? 0;

      // Count group lobbies waiting — exclude ones the user is already in
      if (user) {
        // Get groups the user is a member of
        const { data: myGroups } = await supabase
          .from("group_members")
          .select("match_id")
          .eq("user_id", user.id);
        const myGroupIds = new Set((myGroups ?? []).map((g) => g.match_id as string));

        const { data: openGroups } = await supabase
          .from("group_matches")
          .select("id")
          .eq("status", "waiting");
        const joinable = (openGroups ?? []).filter((g) => !myGroupIds.has(g.id as string));
        total += joinable.length;
      } else {
        // Not signed in — show all open groups
        const { count: groupCount } = await supabase
          .from("group_matches")
          .select("id", { count: "exact", head: true })
          .eq("status", "waiting");
        total += groupCount ?? 0;
      }

      if (!cancelled) setCount(total);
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
