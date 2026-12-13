import playersData from "@/content/players.json";
import type { Player } from "@/domain/types";
import { isTeam, type JerseyVariant } from "./jerseyCatalog";
import { JERSEYS, JERSEY_PLAYERS } from "./jerseyIndex.generated";

/**
 * Profile pictures can be a legend's jersey instead of a photo. The choice is
 * stored in profiles.avatar_url as "jersey:<id>:<team>" (or the legacy
 * "jersey:<id>" which defaults to teams[0]), and "jersey:<id>:<team>:<number>"
 * for one of his other jerseys (AVATAR_JERSEYS). "none" = initials only.
 */
export const JERSEY_AVATAR_PREFIX = "jersey:";
export const NO_AVATAR = "none";

const PLAYERS = playersData as Player[];

/**
 * The legends with a Legends achievement (win a series with him): Hall of Famers, NBA 75, retired
 * jerseys, champions, All-Stars and modern 90+ players. His jerseys are in the locker only if he had a
 * version rated 90+ (AVATAR_JERSEYS); achievements.ts adds the locker's players missing here.
 */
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

/** players.json, plus the locker's players who are only in the pools (Joakim Noah, Chronos…). */
const byId = new Map([...PLAYERS, ...JERSEY_PLAYERS].map((p) => [p.id, p]));

const firstTeam = (team: string) => team.split("/")[0].trim();

/** A player in one of his jerseys: its number, that team's colors first. */
const inJersey = (p: Player, v: JerseyVariant): Player => ({
  ...p,
  number: v.number,
  doubleZero: !!v.doubleZero,
  teams: [v.team, ...p.teams.filter((t) => !isTeam(t, v.team))],
  ...(v.season ? { season: v.season } : {}),
});

/** The locker's jersey for a player in a team and number, if it has one. */
const variantOf = (id: number, team: string | undefined, number: number, doubleZero: boolean) =>
  team === undefined
    ? undefined
    : JERSEYS.find(
        (v) => v.playerId === id && v.team === firstTeam(team) && v.number === number && !!v.doubleZero === doubleZero,
      );

/**
 * Every jersey in the locker (src/domain/players/jerseyCatalog): each team and
 * number a player wore in a version rated 90+, as his player in that jersey.
 */
export interface AvatarJersey {
  /** The cosmetic key: the player id for his main jersey, else "<id>-<team>-<number>". */
  key: string;
  player: Player;
}
export const AVATAR_JERSEYS: AvatarJersey[] = JERSEYS.flatMap((v) => {
  const p = byId.get(v.playerId);
  return p ? [{ key: v.key, player: inJersey(p, v) }] : [];
});

const LOCKER_KEYS = new Set(JERSEYS.map((v) => v.key));

/** Whether a key is one of the locker's jerseys ("16-warriors-35", "12"). */
export function isLockerJerseyKey(key: string): boolean {
  return LOCKER_KEYS.has(key);
}

/** Parse a jersey avatar value into player + team override, in that team's jersey and number when the locker has it. */
export function jerseyAvatarPlayer(url: string | null | undefined): Player | null {
  if (!url?.startsWith(JERSEY_AVATAR_PREFIX)) return null;
  const [idPart, team, numberPart] = url.slice(JERSEY_AVATAR_PREFIX.length).split(":");
  const player = byId.get(Number(idPart)) ?? null;
  if (!player) return null;
  const v = numberPart
    ? variantOf(player.id, team, Number(numberPart), numberPart === "00")
    : !team
      ? variantOf(player.id, player.teams[0], player.number, !!player.doubleZero)
      : undefined;
  if (v) return inJersey(player, v);
  // If a team override is present, reorder teams so that team is first
  if (team && player.teams.includes(team)) {
    return { ...player, teams: [team, ...player.teams.filter((t) => t !== team)] };
  }
  return player;
}

/** The locker key of the jersey a picture value shows ("12", "16-warriors-35"), or null if it isn't a jersey. */
export function jerseyKey(url: string | null | undefined): string | null {
  const p = jerseyAvatarPlayer(url);
  if (!p) return null;
  return variantOf(p.id, p.teams[0], p.number, !!p.doubleZero)?.key ?? String(p.id);
}

/** Build avatar value: jersey:<id>:<team>, plus :<number> when it's one of his other jerseys. */
export function jerseyAvatarValue(player: Player, team?: string): string {
  const t = team ?? player.teams[0];
  const v = team === undefined ? variantOf(player.id, t, player.number, !!player.doubleZero) : undefined;
  const other = v && v.key !== String(player.id);
  return `${JERSEY_AVATAR_PREFIX}${player.id}:${t}${other ? `:${player.doubleZero ? "00" : player.number}` : ""}`;
}
