"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/data/supabase";

/**
 * Who has this match open right now, via a Supabase Realtime presence
 * channel. Purely informational ("Sam is here"): nothing in the game
 * depends on it, so a dropped connection only hides the dot.
 */
export function usePresence(room: string | null, userId: string | null): Set<string> {
  const [here, setHere] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!supabase || !room || !userId) return;
    const client = supabase;
    const channel = client.channel(`presence-${room}`, { config: { presence: { key: userId } } });
    channel
      .on("presence", { event: "sync" }, () => {
        setHere(new Set(Object.keys(channel.presenceState())));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void channel.track({ at: Date.now() });
      });
    return () => {
      void client.removeChannel(channel);
    };
  }, [room, userId]);

  return here;
}
