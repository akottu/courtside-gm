"use client";

import Icon from "@/components/ui/Icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/AuthContext";
import { supabase } from "@/data/supabase";
import { ONLINE_HREF } from "@/domain/modes/catalog";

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

      // Count 1v1 public matches from the last 24 hours.
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: matches } = await supabase
        .from("matches")
        .select("id, host_id")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .gte("created_at", since);

      let joinable = matches ?? [];

      if (uid) {
        // Exclude matches the user created or is already in
        joinable = joinable.filter((m) => String(m.host_id) !== uid);
      }

      if (!cancelled) {
        setCount(joinable.length);
        setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  if (!ready || count === 0) return null;

  return (
    <Link
      href={ONLINE_HREF}
      className="flex w-full items-center justify-between rounded-xl border border-green-500/30 bg-green-500/5 px-4 py-3 transition hover:bg-green-500/10"
    >
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
        </span>
        <span className="text-sm font-bold text-white">
          {count} open game{count !== 1 ? "s" : ""} — join now
        </span>
      </div>
      <span className="text-xs font-semibold text-green-400">
        Join <Icon name="arrow_forward" />
      </span>
    </Link>
  );
}
