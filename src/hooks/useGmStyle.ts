"use client";

import { useEffect, useState } from "react";
import { fetchAvatarUrl } from "@/data/profiles";
import { supabase } from "@/data/supabase";
import { reportError } from "@/data/reportError";
import { isCpuSeatId } from "@/domain/cpu/cpu";
import { parseStyle, type ProfileStyle } from "@/domain/progression/cosmetics";

/** Looks already read this visit, by player id. */
const seen = new Map<string, ProfileStyle>();

/**
 * Another GM's look (their court, ring and so on), read once per visit. Null
 * while loading, for a CPU, or with no id.
 */
export function useGmStyle(userId: string | null | undefined): ProfileStyle | null {
  const [style, setStyle] = useState<ProfileStyle | null>(() => (userId ? (seen.get(userId) ?? null) : null));
  useEffect(() => {
    if (!userId || !supabase || isCpuSeatId(userId)) {
      setStyle(null);
      return;
    }
    const known = seen.get(userId);
    if (known) {
      setStyle(known);
      return;
    }
    let live = true;
    fetchAvatarUrl(supabase, userId)
      .then((url) => {
        const s = parseStyle(url);
        seen.set(userId, s);
        if (live) setStyle(s);
      })
      // Only decoration: the page works without it.
      .catch((e: unknown) => reportError(e, "useGmStyle"));
    return () => {
      live = false;
    };
  }, [userId]);
  return style;
}
