"use client";

import { useEffect } from "react";
import { matchAction } from "@/hooks/matchClient";
import type { MatchRow } from "@/domain/pvp/pvp";

/**
 * On the host's waiting screen for a live Online game: once it has waited a
 * minute, ask the server to seat one of the bots that are online (it checks
 * the timing itself). Nothing shows; the opponent just arrives.
 */
export default function BotWait({ match }: { match: Pick<MatchRow, "id" | "visibility" | "format" | "created_at"> }) {
  useEffect(() => {
    if (match.visibility !== "public" || match.format !== "live") return;
    const due = new Date(match.created_at).getTime() + 61_000;
    let t: ReturnType<typeof setTimeout>;
    const check = () => {
      void matchAction({ op: "bot_check", id: match.id }).catch(() => {});
      t = setTimeout(check, 15_000);
    };
    t = setTimeout(check, Math.max(0, due - Date.now()));
    return () => clearTimeout(t);
  }, [match.id, match.visibility, match.format, match.created_at]);
  return null;
}
