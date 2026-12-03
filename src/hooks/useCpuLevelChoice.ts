"use client";

import { useCallback, useEffect, useState } from "react";
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";

/** The vs CPU page's remembered level (app/play/cpu), shared with the New game screen. */
const CPU_LEVEL_KEY = "cgm-cpu-difficulty";
const CPU_RANDOM_KEY = "cgm-cpu-random";

/** The CPU level the player last picked (or Random), remembered in this browser. */
export function useCpuLevelChoice(): [CpuTier | "random", (level: CpuTier | "random") => void] {
  const [level, setLevel] = useState<CpuTier | "random">("starter");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CPU_LEVEL_KEY);
      if (localStorage.getItem(CPU_RANDOM_KEY) === "1") setLevel("random");
      else if (saved && (CPU_TIER_IDS as readonly string[]).includes(saved)) setLevel(saved as CpuTier);
    } catch {
      /* storage unavailable: start on Starter */
    }
  }, []);
  const choose = useCallback((t: CpuTier | "random") => {
    setLevel(t);
    try {
      localStorage.setItem(CPU_RANDOM_KEY, t === "random" ? "1" : "0");
      if (t !== "random") localStorage.setItem(CPU_LEVEL_KEY, t);
    } catch {
      /* storage unavailable: the choice lasts this visit */
    }
  }, []);
  return [level, choose];
}
