import type { HistoryEntry } from "./draft";

/**
 * Which pick on the board each player went at (1 for the first player up), by his id: the round he was sold in,
 * the last time he came up (a mulligan sends a player back up, and the later sale is the one that stuck). Rounds no
 * one won are skipped.
 */
export function pickOrder(history: readonly Pick<HistoryEntry, "player" | "round" | "winner">[]): Map<number, number> {
  const picks = new Map<number, number>();
  for (const h of history) if (h.winner) picks.set(h.player.id, h.round);
  return picks;
}
