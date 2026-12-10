import playersData from "@/content/players.json";
import type { Player } from "@/domain/types";

/**
 * Profile pictures can be a legend's jersey instead of a photo. The choice is
 * stored in profiles.avatar_url as "jersey:<id>:<team>" (or the legacy
 * "jersey:<id>" which defaults to teams[0]), and "jersey:<id>:<team>:<number>"
 * for a number he also wore (ALT_JERSEYS). "none" = initials only.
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

/**
 * Numbers a legend also wore: earned with him like his main jersey, bought on
 * their own (cosmetic "jersey:<id>-<number>"), shown in that team's colors.
 */
export const ALT_JERSEYS: readonly { playerId: number; number: number; team: string }[] = [
  { playerId: 12, number: 8, team: "Lakers" }, // Kobe Bryant
  { playerId: 1, number: 45, team: "Bulls" }, // Michael Jordan
  { playerId: 2, number: 6, team: "Heat" }, // LeBron James
];

const altOf = (id: number, number: number) => ALT_JERSEYS.find((a) => a.playerId === id && a.number === number);

/** A player in another jersey: that number, that team's colors first. */
const inAlt = (p: Player, alt: { number: number; team: string }): Player => ({
  ...p,
  number: alt.number,
  doubleZero: false,
  teams: [alt.team, ...p.teams.filter((t) => t !== alt.team)],
});

/** Every jersey in the locker: each legend's own, his other numbers right after it. */
export interface AvatarJersey {
  /** The cosmetic key: the player id, or "<id>-<number>" for another number. */
  key: string;
  player: Player;
}
export const AVATAR_JERSEYS: AvatarJersey[] = AVATAR_PLAYERS.flatMap((p) => [
  { key: String(p.id), player: p },
  ...ALT_JERSEYS.filter((a) => a.playerId === p.id).map((a) => ({ key: `${p.id}-${a.number}`, player: inAlt(p, a) })),
]);

/** Whether a jersey key is a real player's other number ("12-8"). */
export function isAltJerseyKey(key: string): boolean {
  const m = /^(\d+)-(\d+)$/.exec(key);
  return !!m && !!altOf(Number(m[1]), Number(m[2]));
}

/** Parse a jersey avatar value into player + team override (and another number he wore). */
export function jerseyAvatarPlayer(url: string | null | undefined): Player | null {
  if (!url?.startsWith(JERSEY_AVATAR_PREFIX)) return null;
  const [idPart, team, numberPart] = url.slice(JERSEY_AVATAR_PREFIX.length).split(":");
  const player = byId.get(Number(idPart)) ?? null;
  if (!player) return null;
  const alt = numberPart ? altOf(player.id, Number(numberPart)) : undefined;
  if (alt) return inAlt(player, alt);
  // If a team override is present, reorder teams so that team is first
  if (team && player.teams.includes(team)) {
    return { ...player, teams: [team, ...player.teams.filter((t) => t !== team)] };
  }
  return player;
}

/** The locker key of the jersey a picture value shows ("12", "12-8"), or null if it isn't a jersey. */
export function jerseyKey(url: string | null | undefined): string | null {
  const p = jerseyAvatarPlayer(url);
  if (!p) return null;
  return altOf(p.id, p.number) && byId.get(p.id)?.number !== p.number ? `${p.id}-${p.number}` : String(p.id);
}

/** Build avatar value: jersey:<id>:<team>, plus :<number> for another number he wore. */
export function jerseyAvatarValue(player: Player, team?: string): string {
  const t = team ?? player.teams[0];
  const other = byId.get(player.id)?.number !== player.number && altOf(player.id, player.number);
  return `${JERSEY_AVATAR_PREFIX}${player.id}:${t}${other ? `:${player.number}` : ""}`;
}
