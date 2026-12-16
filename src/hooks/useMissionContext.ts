"use client";

import { useMemo } from "react";
import type { MissionContext } from "@/domain/progression/missionGoals";
import { isPoolUnlocked } from "@/domain/progression/poolUnlocks";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { useCoins } from "./useCoins";
import { useModeStatuses } from "./useModeStatuses";
import { useWins } from "./useWins";

/**
 * What a mission's tap needs to know (src/domain/progression/missionGoals): the pools and modes this player has
 * open, today's Daily Draft and this week's Weekly Challenge. Null until the unlocks have loaded, so nothing shows
 * as out of reach by mistake.
 */
export function useMissionContext(): MissionContext | null {
  const { wins, loading: winsLoading } = useWins();
  const { purchasedPools, unlockedPools, loading: coinsLoading } = useCoins();
  const { isOpen, loading: modesLoading } = useModeStatuses();
  return useMemo(() => {
    if (winsLoading || coinsLoading || modesLoading) return null;
    return {
      poolOpen: (id: string) => isPoolUnlocked(id, wins, purchasedPools, unlockedPools),
      modeOpen: isOpen,
      dailyDate: dailyTheme().dateLabel,
      challengeWeek: currentChallenge().week,
    };
  }, [wins, winsLoading, purchasedPools, unlockedPools, coinsLoading, isOpen, modesLoading]);
}
