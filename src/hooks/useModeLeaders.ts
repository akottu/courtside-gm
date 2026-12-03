"use client";

import { useEffect, useState } from "react";
import type { ModeLeaderRow } from "@/data/modeStandings";
import { loadStandings } from "./useModeStandings";

/** Each mode's top GM (the first row of its standings), for the "All modes" view; null while loading. */
export function useModeLeaders(ids: string[]): Record<string, ModeLeaderRow | null> | null {
  const [leaders, setLeaders] = useState<Record<string, ModeLeaderRow | null> | null>(null);
  const key = ids.join(",");
  useEffect(() => {
    let active = true;
    const list = key.split(",");
    void Promise.all(list.map((id) => loadStandings(id, true))).then((boards) => {
      if (active) setLeaders(Object.fromEntries(list.map((id, i) => [id, boards[i][0] ?? null])));
    });
    return () => {
      active = false;
    };
  }, [key]);
  return leaders;
}
