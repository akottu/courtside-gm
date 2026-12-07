"use client";

import { createContext, useContext } from "react";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import type { TakenPlayers } from "@/components/draft/PoolPlayersSheet";
import { groupCatalogMode } from "@/domain/modes/modeRules";

/** The group game on screen (its mode and pool), for the Rules and Players buttons on every screen of it. */
export const GroupGameContext = createContext<{ mode: string | null; category: string } | null>(null);

/**
 * A group game's Rules and Players buttons, in the same spot as every other
 * game's (src/components/play/GameInfoButtons). The game opens straight into
 * play; the rules and the pool are a tap away.
 */
export default function GroupInfoButtons({ taken, className }: { taken?: TakenPlayers; className?: string }) {
  const game = useContext(GroupGameContext);
  if (!game) return null;
  return (
    <GameInfoButtons mode={groupCatalogMode(game.mode)} poolId={game.category} taken={taken} className={className} />
  );
}
