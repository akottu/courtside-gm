import type { RosterEntry } from "@/domain/types";

/**
 * A lineup row's React key, saying what the row is: a player (by id) or an open seat (by its number). Player ids
 * are small numbers too, so a bare seat number could equal one: with Kareem Abdul-Jabbar (id 3) picked and PF (seat
 * 3) open, two rows shared a key and React left stale "Open" rows on screen.
 */
export const lineupRowKey = (entry: RosterEntry | null, seat: number) =>
  entry ? `player-${entry.player.id}` : `open-${seat}`;
