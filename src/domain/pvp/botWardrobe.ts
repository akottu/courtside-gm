/**
 * The AI GMs' shopping and dressing up. Each has a team it roots for and a
 * habit with money (flashy ones spend down, savers keep a cushion). When one
 * is online it now and then runs an errand: buys or puts on a jersey, name
 * color or ring, changes the title under its name, or buys a pool. Same rules
 * as people: jerseys and Premium items only once its achievements unlock them,
 * everything at the shop's prices (src/server/botWardrobe does the buying).
 *
 * Deterministic for a (bot, visit): run a visit twice and the second pass
 * finds the item already bought and worn, so it does nothing.
 */
import { botRoll, type Bot } from "./bots";
import { achievementById, unlockedRewards } from "@/domain/progression/achievements";
import { franchiseOf, FRANCHISES, NAME_COLORS, RINGS, type ProfileStyle } from "@/domain/progression/cosmetics";
import { COINS } from "@/domain/progression/coins";
import {
  COURTS,
  HEADERS,
  isPremiumItem,
  ownedTier,
  PREMIUM_ITEMS,
  TIER_NAMES,
  tierItem,
} from "@/domain/progression/premiumCosmetics";
import { tierNeeds, type UpperTier } from "@/domain/progression/cosmeticTiers";
import { AVATAR_JERSEYS, jerseyAvatarPlayer, jerseyAvatarValue } from "@/domain/players/jerseyAvatar";
import { cosmeticPrice, tierOnePrice } from "@/domain/progression/lockerSlots";

export interface BotTaste {
  /** The franchise it roots for (FRANCHISES id). */
  team: string;
  /** Spends on the shiny stuff and keeps little back. */
  flashy: boolean;
}

export const BOT_TASTES: Record<string, BotTaste> = {
  marcusr: { team: "LAL", flashy: true },
  jalenw: { team: "GSW", flashy: true },
  tylerb: { team: "BOS", flashy: false },
  noahk: { team: "CHI", flashy: false },
  devonj: { team: "MIA", flashy: true },
  isaiahp: { team: "NYK", flashy: false },
  coltonm: { team: "DAL", flashy: true },
  andrer: { team: "PHI", flashy: false },
  gabeh: { team: "SAS", flashy: false },
  treyd: { team: "MIL", flashy: true },
};

/** Coins a bot keeps back after any purchase. */
export const BOT_RESERVE = { flashy: 50, saver: 250 } as const;

export function tasteOf(bot: Bot): BotTaste {
  return (
    BOT_TASTES[bot.name] ?? {
      team: FRANCHISES[Math.floor(botRoll(bot.id, "team") * FRANCHISES.length)].id,
      flashy: botRoll(bot.id, "flashy") < 0.5,
    }
  );
}

/** What a bot has to work with. */
export interface Wardrobe {
  coins: number;
  /** What it's wearing (parsed profiles.avatar_url). */
  style: ProfileStyle;
  /** Bought cosmetic ids ("color:LAL", "ring:gold", "jersey:23"). */
  cosmetics: string[];
  /** Achievement ids it has unlocked. */
  achievements: string[];
  /** Pools it could buy now (unlocked, not bought, not free). */
  pools: { id: string; name: string; cost: number }[];
  /** Modes it hasn't opened yet and could buy (src/domain/progression/modeUnlocks). */
  modes?: { id: string; name: string; cost: number }[];
}

export interface BotErrand {
  /** For the tick's log. */
  note: string;
  buy?: { column: "purchased_cosmetics" | "purchased_pools"; item: string; cost: number };
  /** The whole new look, when it changes. */
  wear?: ProfileStyle;
}

interface Item {
  id: string;
  label: string;
  cost: number;
  weight: number;
  patch: Partial<ProfileStyle>;
}

/** Pick from weighted items with a roll in [0, 1). */
function pick<T extends { weight: number }>(items: T[], roll: number): T | null {
  const total = items.reduce((s, i) => s + i.weight, 0);
  if (total <= 0) return null;
  let at = roll * total;
  for (const i of items) {
    at -= i.weight;
    if (at < 0) return i;
  }
  return items[items.length - 1];
}

function shelf(kind: "avatar" | "color" | "ring", w: Wardrobe, taste: BotTaste): Item[] {
  const rewards = unlockedRewards(new Set(w.achievements));
  if (kind === "avatar") {
    return AVATAR_JERSEYS.filter(({ player: p }) => rewards.jerseys.has(p.id)).map(({ key, player: p }) => {
      const theirTeam = franchiseOf(p.teams[0]) === taste.team;
      return {
        id: `jersey:${key}`,
        label: `${p.name}'s ${p.teams[0]} #${p.number} jersey`,
        cost: tierOnePrice("jersey", key) ?? COINS.JERSEY_COST,
        weight: (theirTeam ? 5 : 1) * (p.rating >= 95 ? 2 : 1),
        patch: { avatar: jerseyAvatarValue(p) },
      };
    });
  }
  // Every name color is just bought, Premium ones included.
  if (kind === "color") {
    return Object.keys(NAME_COLORS)
      .filter((id) => tierOnePrice("color", id) !== null)
      .sort()
      .map((id) => {
        const franchise = FRANCHISES.some((f) => f.id === id);
        return {
          id: `color:${id}`,
          label: `the ${NAME_COLORS[id].label} name color`,
          cost: tierOnePrice("color", id)!,
          weight: id === taste.team ? 8 : franchise ? 0.3 : taste.flashy ? 3 : 1,
          patch: { color: id },
        };
      });
  }
  return Object.keys(RINGS)
    .filter((id) => !isPremiumItem("ring", id) || rewards.rings.has(id))
    .filter((id) => tierOnePrice("ring", id) !== null)
    .sort()
    .map((id) => ({
      id: `ring:${id}`,
      label: `the ${RINGS[id].label} ring`,
      cost: tierOnePrice("ring", id)!,
      weight: taste.flashy ? tierOnePrice("ring", id)! / 500 : 1,
      patch: { ring: id },
    }));
}

const same = (a: ProfileStyle, b: ProfileStyle) =>
  a.avatar === b.avatar &&
  a.color === b.color &&
  a.ring === b.ring &&
  a.title === b.title &&
  a.ringTier === b.ringTier &&
  a.colorTier === b.colorTier &&
  a.court === b.court &&
  a.header === b.header;

/**
 * The bigger buys: its team's court and banner, the tiers of a Premium ring it
 * has earned and of a Premium name color (src/domain/progression/premiumCosmetics).
 */
function premiumShelf(taste: BotTaste, w: Wardrobe): Item[] {
  const rewards = unlockedRewards(new Set(w.achievements));
  const items: Item[] = [];
  const court = COURTS[taste.team];
  if (court) {
    items.push({
      id: `court:${taste.team}`,
      label: `the ${court.label} court`,
      cost: tierOnePrice("court", taste.team)!,
      weight: 4,
      patch: { court: taste.team },
    });
  }
  const header = HEADERS[taste.team];
  if (header) {
    items.push({
      id: `header:${taste.team}`,
      label: `the ${header.label} banner`,
      cost: tierOnePrice("header", taste.team)!,
      weight: 3,
      patch: { header: taste.team },
    });
  }
  // Every tier is on the shelf, so a visit always picks the same thing; an upgrade it can't make yet (the
  // tier below isn't owned) is no errand. Running a visit again then finds it bought and worn.
  // The Premium rings it has earned and the Premium name colors, upgraded (tier I is on the plain shelf).
  for (const type of ["ring", "color"] as const) {
    // A Premium ring once it's earned; any Premium name color (they're just bought).
    const earned = type === "ring" ? rewards.rings : new Set(PREMIUM_ITEMS.color);
    for (const key of PREMIUM_ITEMS[type].filter((k) => earned.has(k))) {
      const label = (type === "ring" ? RINGS : NAME_COLORS)[key].label;
      for (const tier of [2, 3] as const) {
        items.push({
          id: tierItem(type, key, tier),
          label: `the ${label} ${type === "ring" ? "ring" : "name color"} ${TIER_NAMES[tier]}`,
          cost: cosmeticPrice(tierItem(type, key, tier))!,
          weight: taste.flashy ? 1 : 0.3,
          patch: type === "ring" ? { ring: key, ringTier: tier } : { color: key, colorTier: tier },
        });
      }
    }
  }
  return items;
}

/**
 * The errand a bot runs on a visit (its online window), or null when it has
 * nothing to do: nothing earned, already wearing it, or saving up.
 */
export function planBotErrand(bot: Bot, w: Wardrobe, visit: number): BotErrand | null {
  const taste = tasteOf(bot);
  // Its first picture is worth dipping into the cushion for.
  const reserve = !jerseyAvatarPlayer(w.style.avatar) ? 0 : taste.flashy ? BOT_RESERVE.flashy : BOT_RESERVE.saver;
  const affordable = (cost: number) => w.coins - cost >= reserve;
  const roll = (what: string) => botRoll(bot.id, what, visit);
  // A bot with no picture yet goes for one first.
  const errand = jerseyAvatarPlayer(w.style.avatar) ? roll("errand") : 0;

  // Pools and modes: about one errand in seven between them.
  if (errand >= 0.86 && (w.modes ?? []).length > 0 && roll("buy-kind") < 0.5) {
    const m = pick(
      [...(w.modes ?? [])]
        .sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id))
        .map((x) => ({ ...x, weight: 1 })),
      roll("mode"),
    );
    if (!m || !affordable(m.cost)) return null;
    return {
      note: `unlocked ${m.name} (${m.cost})`,
      buy: { column: "purchased_cosmetics", item: `mode:${m.id}`, cost: m.cost },
    };
  }
  if (errand >= 0.86) {
    const pool = pick(
      [...w.pools].sort((a, b) => a.id.localeCompare(b.id)).map((p) => ({ ...p, weight: 1 })),
      roll("pool"),
    );
    if (!pool || !affordable(pool.cost)) return null;
    return {
      note: `bought the ${pool.name} pool (${pool.cost})`,
      buy: { column: "purchased_pools", item: pool.id, cost: pool.cost },
    };
  }

  // A new title: about one in five.
  if (errand >= 0.66) {
    const worn = jerseyAvatarPlayer(w.style.avatar);
    const titles = [...w.achievements]
      .filter((id) => achievementById.has(id))
      .sort()
      .map((id) => ({
        id,
        weight: id === `franchise-${taste.team}` || (worn && id === `legend-${worn.id}`) ? 6 : 1,
      }));
    const title = pick(titles, roll("title"));
    if (!title || title.id === w.style.title) return null;
    return {
      note: `now goes by "${achievementById.get(title.id)!.name}"`,
      wear: { ...w.style, title: title.id },
    };
  }

  // Premium: about one errand in ten, and only out of what it can spare.
  if (errand >= 0.56) {
    const item = pick(premiumShelf(taste, w), roll("premium"));
    if (!item) return null;
    const needs = tierNeeds(item.id);
    if (needs && !w.cosmetics.includes(needs)) return null;
    // Never back down to a tier below one it owns.
    const set = /^(ring|color):([a-z_]+)/.exec(item.id);
    const tier = item.patch.ringTier ?? item.patch.colorTier ?? 1;
    if (set && ownedTier(set[1] as "ring" | "color", set[2], w.cosmetics) > tier) return null;
    const wear = { ...w.style, ...item.patch };
    if (w.cosmetics.includes(item.id)) return same(wear, w.style) ? null : { note: `put on ${item.label}`, wear };
    if (!affordable(item.cost)) return null;
    return {
      note: `bought ${item.label} (${item.cost})`,
      buy: { column: "purchased_cosmetics", item: item.id, cost: item.cost },
      wear,
    };
  }

  // The rest: a jersey, name color or ring. A bot with no picture yet starts with a jersey.
  const kinds = ["avatar", "color", "ring"] as const;
  let kind = kinds[Math.floor(roll("kind") * kinds.length)];
  if (!jerseyAvatarPlayer(w.style.avatar) && shelf("avatar", w, taste).length > 0) kind = "avatar";
  const item = pick(shelf(kind, w, taste), roll("item"));
  if (!item) return null;
  // A name color or ring it owns goes on at the best tier it owns: never a step down.
  const owned = kind === "avatar" ? 0 : ownedTier(kind, item.patch[kind]!, w.cosmetics);
  const best = owned > 1 ? (owned as UpperTier) : undefined;
  const patch =
    kind === "ring"
      ? { ...item.patch, ringTier: best }
      : kind === "color"
        ? { ...item.patch, colorTier: best }
        : item.patch;
  const wear = { ...w.style, ...patch };
  if (same(wear, w.style)) return null;
  if (owned > 0 || w.cosmetics.includes(item.id)) return { note: `put on ${item.label}`, wear };
  if (!affordable(item.cost)) return null;
  return {
    note: `bought ${item.label} (${item.cost})`,
    buy: { column: "purchased_cosmetics", item: item.id, cost: item.cost },
    wear,
  };
}
