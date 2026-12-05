"use client";

import { useEffect, useState } from "react";
import { ONLINE_HREF } from "@/domain/modes/catalog";

/**
 * Where a game was started: Custom Game, Online, or straight from home (the
 * mode tiles, Quick Play…). The results and draft screens use it to offer the
 * way back ("New Custom Game", "Back to Online").
 *
 * Solo games carry it in the URL as ?from=custom; it's remembered for the
 * session so the standard game's /results page (which has no query) knows too.
 * Head-to-head and group games don't use this: their origin is the match's
 * visibility (components/play/BackButton, backTargetOf).
 */
export type GameOrigin = "custom" | "online" | "home";

const KEY = "cgm-origin";

export const ORIGIN_LINKS: Record<GameOrigin, { href: string; label: string }> = {
  custom: { href: "/play/friends", label: "New Custom Game" },
  online: { href: ONLINE_HREF, label: "Back to Online" },
  home: { href: "/", label: "Home" },
};

const isOrigin = (v: unknown): v is GameOrigin => v === "custom" || v === "online" || v === "home";

/** Reads (and remembers) this game's origin. "home" until mounted. */
export function useGameOrigin(): GameOrigin {
  const [origin, setOrigin] = useState<GameOrigin>("home");
  useEffect(() => {
    try {
      const from = new URLSearchParams(window.location.search).get("from");
      if (isOrigin(from)) {
        sessionStorage.setItem(KEY, from);
        setOrigin(from);
      } else if (window.location.pathname.startsWith("/results")) {
        const saved = sessionStorage.getItem(KEY);
        setOrigin(isOrigin(saved) ? saved : "home");
      } else {
        // A game started without ?from= came from home.
        sessionStorage.removeItem(KEY);
      }
    } catch {
      /* storage unavailable: treat as home */
    }
  }, []);
  return origin;
}

/**
 * The same game again: this page's URL with the pool pinned (or dropped, for
 * a new pool) and a fresh cache-buster, so mode, CPU level and origin carry over.
 */
export function rerunUrl(category: string | null): string {
  const u = new URL(window.location.href);
  if (category) u.searchParams.set("category", category);
  else u.searchParams.delete("category");
  u.searchParams.set("t", String(Date.now()));
  return u.pathname + u.search;
}
