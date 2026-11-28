"use client";

import { createContext, useContext } from "react";
import type { HomeSeed } from "@/data/homeLoaders";

/**
 * The public data the server filled the home page in with (src/data/homeLoaders),
 * for the cards to start from. Null away from the home page.
 */
const HomeSeedContext = createContext<HomeSeed | null>(null);

export const HomeSeedProvider = HomeSeedContext.Provider;

export function useHomeSeed(): HomeSeed | null {
  return useContext(HomeSeedContext);
}
