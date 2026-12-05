"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/data/supabase";
import { applyOptOutParam, fetchIsAdmin, markAdminSession, setTrackingSignedIn, trackVisit } from "@/data/track";

/**
 * Tags the current session with traffic_type=internal when the logged-in user
 * is an admin (the server says so: /api/account/admin).  GA4's "Internal Traffic" data filter (set to Active) will
 * then exclude these events from reports.
 *
 * The same check keeps the admin out of the funnel tracking (src/data/track), and
 * records the day's visit once it's known.
 *
 * Uses the Supabase singleton directly instead of useAuth() so it can render
 * outside AuthProvider during static generation without erroring.
 */
export default function GaInternalTag() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    // Funnel tracking starts here too, once we know whether this is the admin.
    applyOptOutParam();
    if (!supabase) {
      trackVisit();
      return;
    }
    void supabase.auth
      .getUser()
      .then(async ({ data }) => {
        setTrackingSignedIn(Boolean(data.user));
        if (data.user && (await fetchIsAdmin())) {
          setIsAdmin(true);
          markAdminSession();
        }
      })
      // Signed-in state unknown: count the visit as a player's (the finally below still runs).
      .catch(() => {})
      .finally(() => trackVisit());
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    const gaId = process.env.NEXT_PUBLIC_GA_ID;
    if (!gaId || typeof window === "undefined") return;

    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === "function") {
      w.gtag("config", gaId, { traffic_type: "internal" });
    }
  }, [isAdmin]);

  return null;
}
