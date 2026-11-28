import playersData from "@/content/players.json";
import type { Player } from "@/domain/types";

/**
 * Profile pictures can be a legend's jersey instead of a photo. The choice is
 * stored in profiles.avatar_url as "jersey:<id>:<team>" (or the legacy
 * "jersey:<id>" which defaults to teams[0]). "none" = initials only.
 */
export const JERSEY_AVATAR_PREFIX = "jersey:";
export const NO_AVATAR = "none";

const PLAYERS = playersData as Player[];

/** Players whose jerseys you can unlock: Hall of Famers, NBA 75, and retired jerseys. */
export const AVATAR_PLAYERS: Player[] = PLAYERS.filter(
  (p) =>
    (p as Player & { categories?: string[] }).categories?.some(
      (c) =>
        c === "hall-of-fame" ||
        c === "nba-75" ||
        c === "retired-jerseys" ||
        c === "champions" ||
        c === "all-stars" ||
        c === "modern-day",
    ) &&
    // Modern Day players need 90+ rating to be unlockable; legends are all in
    ((p as Player & { categories?: string[] }).categories!.some((c) => c !== "modern-day") || p.rating >= 90),
).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));

const byId = new Map(PLAYERS.map((p) => [p.id, p]));

/** Parse a jersey avatar value into player + team override. */
export function jerseyAvatarPlayer(url: string | null | undefined): Player | null {
  if (!url?.startsWith(JERSEY_AVATAR_PREFIX)) return null;
  const rest = url.slice(JERSEY_AVATAR_PREFIX.length);
  const colonIdx = rest.indexOf(":");
  const id = colonIdx >= 0 ? Number(rest.slice(0, colonIdx)) : Number(rest);
  const team = colonIdx >= 0 ? rest.slice(colonIdx + 1) : null;
  const player = byId.get(id) ?? null;
  if (!player) return null;
  // If a team override is present, reorder teams so that team is first
  if (team && player.teams.includes(team)) {
    return { ...player, teams: [team, ...player.teams.filter((t) => t !== team)] };
  }
  return player;
}

/** Build avatar value: jersey:<id>:<team> */
export function jerseyAvatarValue(player: Player, team?: string): string {
  const t = team ?? player.teams[0];
  return `${JERSEY_AVATAR_PREFIX}${player.id}:${t}`;
}

/** Extract just the player ID from a jersey avatar value. */
export function jerseyAvatarId(url: string): number | null {
  if (!url.startsWith(JERSEY_AVATAR_PREFIX)) return null;
  const rest = url.slice(JERSEY_AVATAR_PREFIX.length);
  const colonIdx = rest.indexOf(":");
  return Number(colonIdx >= 0 ? rest.slice(0, colonIdx) : rest);
}
