/**
 * The defaults: eight practice kits, one muted color each, so no slot is ever
 * empty. A kit dresses all five slots: a practice pinny (the picture), a name
 * color, a plain ring, a maple practice court with the lane painted, and a
 * header lightly tinted. Every kit item is free, owned by everyone from the
 * start, and has no tiers. A new account is given one kit at random and wears
 * it in every slot; after that any default can be worn in any slot.
 *
 * The colors are muted on purpose, so the bought ones (bright solids,
 * gradients, team colors) still read as an upgrade.
 *
 * Stored in the style (src/domain/progression/cosmetics.ts) as the kit `d`;
 * the items' keys are "kit-<id>" in the name color, ring, court and header
 * tables, and the picture is "pinny:<id>".
 */

export type KitId = "fog" | "tan" | "ochre" | "brick" | "plum" | "harbor" | "pine" | "moss";

export interface Kit {
  id: KitId;
  label: string;
  /** The pinny, the ring and the lane. */
  base: string;
  /** The name: a lighter shade, readable on the dark background. */
  text: string;
  /** The lane, where the base would vanish into the maple. */
  lane?: string;
}

export const KITS: readonly Kit[] = [
  { id: "fog", label: "Fog", base: "#9AA1A8", text: "#D5DADF" },
  // Dark tan everywhere (lighter tan wouldn't show on the maple court); the name a lighter shade to read.
  { id: "tan", label: "Tan", base: "#8A6A48", text: "#D9BE9C" },
  { id: "ochre", label: "Ochre", base: "#B08A2E", text: "#E3C26B" },
  { id: "brick", label: "Brick", base: "#A0503C", text: "#E09A84" },
  { id: "plum", label: "Plum", base: "#7B5577", text: "#C9A3C4" },
  { id: "harbor", label: "Harbor", base: "#3F6A8A", text: "#93BBD8" },
  { id: "pine", label: "Pine", base: "#3D6E62", text: "#8CC4B4" },
  { id: "moss", label: "Moss", base: "#6E7A45", text: "#B8C68A" },
];

const BY_ID = new Map(KITS.map((k) => [k.id, k]));

/** The kit with this id, or undefined. */
export function kitById(id: unknown): Kit | undefined {
  return typeof id === "string" ? BY_ID.get(id as KitId) : undefined;
}

export const KIT_PREFIX = "kit-";
export const PINNY_PREFIX = "pinny:";

/** A kit item's key in the name color, ring, court and header tables ("kit-fog"). */
export const kitKey = (id: KitId): string => `${KIT_PREFIX}${id}`;

/** Whether a table key is a kit item ("kit-fog"). */
export const isKitKey = (key: string | null | undefined): boolean =>
  !!key && key.startsWith(KIT_PREFIX) && BY_ID.has(key.slice(KIT_PREFIX.length) as KitId);

/** The pinny picture value for a kit ("pinny:fog"). */
export const pinnyAvatar = (id: KitId): string => `${PINNY_PREFIX}${id}`;

/** The kit a pinny picture shows, or undefined if the picture isn't a pinny. */
export function pinnyKit(avatar: string | null | undefined): Kit | undefined {
  return avatar?.startsWith(PINNY_PREFIX) ? kitById(avatar.slice(PINNY_PREFIX.length)) : undefined;
}

/**
 * The kit for an account that needs one picked without a random draw (the
 * browser's fallback when the signup trigger didn't run): the same id always
 * gets the same kit, spread evenly over the eight.
 */
export function kitForId(id: string): KitId {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return KITS[(h >>> 0) % KITS.length].id;
}

/** The kit's banner: its color across, strongest on the left (where a standings row shows it most). */
export const kitHeaderCss = (k: Kit): string => `linear-gradient(120deg,${k.base} 0%,${k.base}DD 55%,${k.base}99 100%)`;
