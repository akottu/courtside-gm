"use client";

import { useEffect, useState } from "react";
import { loadPoolData } from "@/data/poolData";
import { reportError } from "@/data/reportError";

/**
 * Whether the player pools are here to use, loading them if not. False on the
 * first render everywhere (the server's HTML and the browser's first render
 * match), then true once they've loaded.
 */
export function usePoolData(): { ready: boolean; failed: boolean } {
  const [state, setState] = useState({ ready: false, failed: false });
  useEffect(() => {
    let live = true;
    loadPoolData()
      .then(() => live && setState({ ready: true, failed: false }))
      .catch((err: unknown) => {
        reportError(err, "pool data");
        if (live) setState({ ready: false, failed: true });
      });
    return () => {
      live = false;
    };
  }, []);
  return state;
}

/**
 * Nothing to do: importing this module (which imports src/data/poolData) sets up
 * the browser's fallback for a page that uses players before they've loaded.
 * The root layout calls it (<PoolDataSetup>) so every page has the fallback.
 */
export function usePoolDataFallback(): void {}
