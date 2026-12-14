import { KITS, sellsKits, TEAM_KITS, type Kit } from "@/domain/players/jerseyEras";
import { COINS } from "./coins";

/**
 * A team's kits in the locker: every jersey wears its team's free kit, and each of the locker's teams sells its two
 * other kits (home, away or alt) once, for every jersey of that team in every era. A kit bought is stored like any
 * cosmetic, as "uniform:<team>:<kit>" ("uniform:trail-blazers:alt"); the kit worn is ProfileStyle.uniform.
 */

const PREFIX = "uniform:";

const slugOf = (team: string) =>
  team
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const TEAM_OF_SLUG = new Map(Object.keys(TEAM_KITS).map((team) => [slugOf(team), team]));

/** The jersey team a pool or players.json team name means ("SuperSonics/Thunder" is the SuperSonics). */
export const kitTeam = (team: string): string => team.split("/")[0].trim();

/** The free kit of a team ("away" for most, the Lakers' gold "home"), or null for a team without kits. */
export function freeKit(team: string): Kit | null {
  const t = kitTeam(team);
  return Object.prototype.hasOwnProperty.call(TEAM_KITS, t) ? TEAM_KITS[t].free : null;
}

/** The kits a team sells: its two besides the free one, or none for a team outside the locker. */
export function kitsForSale(team: string): Kit[] {
  const t = kitTeam(team);
  return sellsKits(t) ? KITS.filter((k) => k !== TEAM_KITS[t].free) : [];
}

/** A team's kit as a cosmetic id ("uniform:lakers:alt"). */
export const kitItem = (team: string, kit: Kit): string => `${PREFIX}${slugOf(kitTeam(team))}:${kit}`;

/** The team and kit of a kit's cosmetic id, or null if it isn't one for sale. */
export function parseKitItem(id: string): { team: string; kit: Kit } | null {
  if (!id.startsWith(PREFIX)) return null;
  const [slug, kit] = id.slice(PREFIX.length).split(":");
  const team = TEAM_OF_SLUG.get(slug);
  if (!team || !kitsForSale(team).includes(kit as Kit)) return null;
  return { team, kit: kit as Kit };
}

/** What a kit's cosmetic id costs, or null if it isn't a kit for sale. */
export const kitPrice = (id: string): number | null => (parseKitItem(id) ? COINS.TEAM_KIT_PRICE : null);

/** Whether a GM can wear a team's kit: its free one always, the others once bought. */
export function ownsKit(team: string, kit: Kit, owned: readonly string[]): boolean {
  return freeKit(team) === kit || (kitsForSale(team).includes(kit) && owned.includes(kitItem(team, kit)));
}

/** The kit to show on a team's jersey: the one asked for if the GM owns it, otherwise the team's free kit. */
export function kitToWear(team: string, wanted: Kit | undefined, owned: readonly string[]): Kit | undefined {
  return wanted && ownsKit(team, wanted, owned) && wanted !== freeKit(team) ? wanted : undefined;
}
