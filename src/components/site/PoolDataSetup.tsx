"use client";

import { usePoolDataFallback } from "@/hooks/usePoolData";

/** In the root layout: every page gets the browser's way to load the player pools (src/data/poolData). */
export default function PoolDataSetup() {
  usePoolDataFallback();
  return null;
}
