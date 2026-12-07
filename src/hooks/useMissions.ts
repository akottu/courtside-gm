"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { fetchMissions } from "@/data/missions";
import { reportError } from "@/data/reportError";
import type { MissionsReport } from "@/domain/progression/missions";

/**
 * The signed-in player's daily, weekly and monthly missions with their
 * progress, loaded once when the missions card mounts (and paid on the
 * server as they're checked). Null while loading or signed out.
 */
export function useMissions(): { report: MissionsReport | null; failed: boolean } {
  const { user } = useAuth();
  const [report, setReport] = useState<MissionsReport | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchMissions()
      .then((r) => {
        if (!cancelled) setReport(r);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFailed(true);
        reportError(err, "missions");
      });
    return () => {
      cancelled = true;
    };
  }, [user]);
  return { report, failed };
}
