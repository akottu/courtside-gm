"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function OpenGamesAlert() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    (async () => {
      // Count open matches waiting for opponents
      const { count: openCount } = await supabase
        .from("matches")
        .select("id", { count: "exact", head: true })
        .eq("status", "waiting");

      // Count open group lobbies
      const { count: groupCount } = await supabase
        .from("group_matches")
        .select("id", { count: "exact", head: true })
        .eq("status", "waiting");

      if (!cancelled) {
        setCount((openCount ?? 0) + (groupCount ?? 0));
      }
    })();

    return () => { cancelled = true; };
  }, []);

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
