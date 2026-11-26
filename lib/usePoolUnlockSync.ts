"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/lib/AuthContext";
import { postAsUser } from "@/lib/getAccessToken";

/**
 * Retroactive pool unlock sync — runs once per session.
 *
 * Asks the server to re-check every winning roster against the pool unlock
 * conditions and record anything already earned but not yet tracked. The
 * check runs on the server so the browser can't unlock pools by itself.
 */
export function usePoolUnlockSync() {
  const { user } = useAuth();
  const ranRef = useRef(false);

  useEffect(() => {
    if (!user || ranRef.current) return;
    ranRef.current = true;
    void postAsUser("/api/pools/sync", {});
  }, [user]);
}
