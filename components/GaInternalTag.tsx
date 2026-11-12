"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const ADMIN_EMAIL = "akottu@gmail.com";

/**
 * Tags the current session with traffic_type=internal when the logged-in user
 * is the admin.  GA4's "Internal Traffic" data filter (set to Active) will
 * then exclude these events from reports.
 *
 * Uses the Supabase singleton directly instead of useAuth() so it can render
 * outside AuthProvider during static generation without erroring.
 */
export default function GaInternalTag() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email === ADMIN_EMAIL) setIsAdmin(true);
    });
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
