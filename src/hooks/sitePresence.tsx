"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "@/data/supabase";

/**
 * How many signed-in GMs have the site open right now, from one Supabase
 * Realtime presence channel every page joins. Signed-in visitors are counted
 * once each however many tabs they have open; signed-out visitors listen but
 * aren't counted. Nothing is written to the database. Null until the first
 * sync, or when Realtime isn't available.
 */
const SitePresence = createContext<number | null>(null);

export function SitePresenceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const key = userId ?? `anon-${Math.random().toString(36).slice(2)}`;
    const channel = client.channel("presence-site", { config: { presence: { key } } });
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setCount(Object.keys(state).filter((k) => !k.startsWith("anon-")).length);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && userId) void channel.track({ at: Date.now() });
      });
    return () => {
      void client.removeChannel(channel);
    };
  }, [userId]);

  return <SitePresence.Provider value={count}>{children}</SitePresence.Provider>;
}

/** Signed-in GMs on the site right now (null until known). */
export const useOnlineCount = () => useContext(SitePresence);
