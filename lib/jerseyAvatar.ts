import playersData from "@/data/players.json";
import type { Player } from "./types";

/**
 * Profile pictures can be a legend's jersey instead of a photo. The choice is
 * stored in profiles.avatar_url as "jersey:<player id>" (or "none" for
 * initials), so it needs no new columns and shows everywhere an avatar does.
 */
export const JERSEY_AVATAR_PREFIX = "jersey:";
export const NO_AVATAR = "none";

const PLAYERS = playersData as Player[];

/** Players whose jerseys you can unlock: Hall of Famers, NBA 75, and retired jerseys. */
export const AVATAR_PLAYERS: Player[] = PLAYERS.filter((p) =>
  (p as Player & { categories?: string[] }).categories?.some((c) => c === "hall-of-fame" || c === "nba-75" || c === "retired-jerseys")
).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));

const byId = new Map(PLAYERS.map((p) => [p.id, p]));

/** The legend whose jersey this avatar value shows, if it's a jersey avatar. */
export function jerseyAvatarPlayer(url: string | null | undefined): Player | null {
  if (!url?.startsWith(JERSEY_AVATAR_PREFIX)) return null;
  return byId.get(Number(url.slice(JERSEY_AVATAR_PREFIX.length))) ?? null;
}

export const jerseyAvatarValue = (player: Player) => `${JERSEY_AVATAR_PREFIX}${player.id}`;
