"use client";

import { useEffect } from "react";
import { useAuth } from "@/lib/AuthContext";

const ADMIN_EMAIL = "akottu@gmail.com";

/**
 * Tags the current session with traffic_type=internal when the logged-in user
 * is the admin.  GA4's "Internal Traffic" data filter (set to Active) will
 * then exclude these events from reports.
 */
export default function GaInternalTag() {
  const { user } = useAuth();

  useEffect(() => {
    if (user?.email !== ADMIN_EMAIL) return;
    const gaId = process.env.NEXT_PUBLIC_GA_ID;
    if (!gaId || typeof window === "undefined") return;

    // gtag is injected by @next/third-parties/google
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === "function") {
      w.gtag("config", gaId, { traffic_type: "internal" });
    }
  }, [user]);

  return null;
}
