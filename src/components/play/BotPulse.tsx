"use client";

import { useEffect } from "react";

const KEY = "csgm:bot-pulse";
const EVERY_MS = 3 * 60_000;

/**
 * Keeps the bots (src/domain/pvp/bots) going: while someone has the site open, their
 * browser pings /api/bots/tick every few minutes. The server only does what
 * the bots had planned for by then, so extra pings are harmless.
 */
export default function BotPulse() {
  useEffect(() => {
    const ping = () => {
      if (document.visibilityState !== "visible") return;
      try {
        const last = Number(localStorage.getItem(KEY) ?? 0);
        if (Date.now() - last < EVERY_MS) return;
        localStorage.setItem(KEY, String(Date.now()));
      } catch {
        // No storage: the interval still spaces pings out.
      }
      void fetch("/api/bots/tick", { cache: "no-store" }).catch(() => {});
    };
    const first = setTimeout(ping, 5_000);
    const t = setInterval(ping, EVERY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return null;
}
