"use client";

import { useEffect, useState } from "react";
import { loadPoolData } from "@/data/poolData";
import { reportError } from "@/data/reportError";
import { playerHonours } from "@/domain/players/poolData";
import type { Player } from "@/domain/types";

type Honours = Pick<Player, "season" | "accolades" | "seasonAccolades" | "teams">;

/**
 * A player with his honours filled in: as given when he has them, otherwise looked up in the player pools (loading
 * them if this page hasn't), so a card shows his accolades even where he was carried without them (Franchise).
 */
export function usePlayerHonours<P extends Honours & { id: number }>(player: P): P {
  const missing = player.accolades.length === 0 && !player.seasonAccolades?.length;
  const [found, setFound] = useState<Pick<Player, "accolades" | "seasonAccolades"> | null>(null);
  useEffect(() => {
    if (!missing) return;
    let live = true;
    loadPoolData()
      .then(() => {
        const h = playerHonours(player.id, player.season);
        if (live && h) setFound(h);
      })
      .catch((err: unknown) => reportError(err, "player honours"));
    return () => {
      live = false;
    };
  }, [missing, player.id, player.season]);
  return missing && found ? { ...player, ...found } : player;
}
