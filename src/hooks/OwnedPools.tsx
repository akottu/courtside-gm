"use client";

import { createContext, useContext } from "react";

const everyPool = () => true;

/**
 * Which pools a game started on this page may be drawn from. A mode's page
 * sits in a ModeGate, which provides the pools the signed-in player owns
 * (unlocked and bought); outside one (signed out, Mode of the Week, a pool
 * that opens the mode) every pool.
 */
const OwnedPoolsContext = createContext<(poolId: string) => boolean>(everyPool);

export const OwnedPoolsProvider = OwnedPoolsContext.Provider;

/** The pools a random pick on this page may come from (see OwnedPoolsContext). */
export function useOwnedPools(): (poolId: string) => boolean {
  return useContext(OwnedPoolsContext);
}
