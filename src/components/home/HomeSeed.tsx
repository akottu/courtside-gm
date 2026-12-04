"use client";

import { createContext, useContext, useMemo } from "react";
import type { HomeSeed } from "@/data/homeLoaders";
import { useMounted } from "@/hooks/useMounted";

/**
 * The public data the server filled the home page in with (src/data/homeLoaders),
 * for the cards to start from. Null away from the home page.
 */
const HomeSeedContext = createContext<HomeSeed | null>(null);

export const HomeSeedProvider = HomeSeedContext.Provider;

export function useHomeSeed(): HomeSeed | null {
  return useContext(HomeSeedContext);
}

/** When the server built the home page (ms). Null away from the home page. */
const HomeBuiltAtContext = createContext<number | null>(null);

export const HomeBuiltAtProvider = HomeBuiltAtContext.Provider;

/**
 * "Now" for a home card working out today, this week or this month. The page is cached
 * and may have been built on an earlier day, so the server and the browser's first render
 * both use when it was built (they must match, or React throws the page away: #418);
 * after that, the real time. Away from the home page, the real time.
 */
export function useHomeNow(): Date {
  const builtAt = useContext(HomeBuiltAtContext);
  const mounted = useMounted();
  return useMemo(() => new Date(!mounted && builtAt !== null ? builtAt : Date.now()), [mounted, builtAt]);
}
