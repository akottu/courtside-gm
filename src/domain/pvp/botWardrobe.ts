/**
 * The AI GMs' shopping and dressing up. Each has a team it roots for and a
 * habit with money (flashy ones spend down, savers keep a cushion). When one
 * is online it now and then runs an errand: buys or puts on a jersey, name
 * color or ring it has earned, changes the title under its name, or buys a
 * pool. Same rules as people: only what its achievements unlocked, at the
 * shop's prices (src/server/botWardrobe does the buying).
 *
 * Deterministic for a (bot, visit): run a visit twice and the second pass
 * finds the item already bought and worn, so it does nothing.
 */
import { botRoll, type Bot } from "./bots";
import { achievementById, unlockedRewards } from "@/domain/progression/achievements";
import { franchiseOf, FRANCHISES, NAME_COLORS, RINGS, type ProfileStyle } from "@/domain/progression/cosmetics";
import { COINS } from "@/domain/progression/coins";
import { AVATAR_PLAYERS, jerseyAvatarPlayer, jerseyAvatarValue } from "@/domain/players/jerseyAvatar";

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
    return AVATAR_PLAYERS.filter((p) => rewards.jerseys.has(p.id)).map((p) => {
      const team = p.teams.find((t) => franchiseOf(t) === taste.team);
      return {
        id: `jersey:${p.id}`,
        label: `${p.name}'s jersey`,
        cost: COINS.JERSEY_COST,
        weight: (team ? 5 : 1) * (p.rating >= 95 ? 2 : 1),
        patch: { avatar: jerseyAvatarValue(p, team) },
      };
    });
  }
  if (kind === "color") {
    return Array.from(rewards.colors)
      .filter((id) => NAME_COLORS[id])
      .sort()
      .map((id) => {
        const c = NAME_COLORS[id];
        const franchise = FRANCHISES.some((f) => f.id === id);
        return {
          id: `color:${id}`,
          label: `the ${c.label} name color`,
          cost: c.cost,
          weight: id === taste.team ? 8 : franchise ? 0.3 : taste.flashy ? 3 : 1,
          patch: { color: id },
        };
      });
  }
  return Array.from(rewards.rings)
    .filter((id) => RINGS[id])
    .sort()
    .map((id) => ({
      id: `ring:${id}`,
      label: `the ${RINGS[id].label} ring`,
      cost: RINGS[id].cost,
      weight: taste.flashy ? RINGS[id].cost / 500 : 1,
      patch: { ring: id },
    }));
}

const same = (a: ProfileStyle, b: ProfileStyle) =>
  a.avatar === b.avatar && a.color === b.color && a.ring === b.ring && a.title === b.title;

/**
 * The errand a bot runs on a visit (its online window), or null when it has
 * nothing to do: nothing earned, already wearing it, or saving up.
 */
export function planBotErrand(bot: Bot, w: Wardrobe, visit: number): BotErrand | null {
  const taste = tasteOf(bot);
  // Its first picture is worth dipping into the cushion for.
  const reserve = !w.style.avatar ? 0 : taste.flashy ? BOT_RESERVE.flashy : BOT_RESERVE.saver;
  const affordable = (cost: number) => w.coins - cost >= reserve;
  const roll = (what: string) => botRoll(bot.id, what, visit);
  // A bot with no picture yet goes for one first.
  const errand = w.style.avatar ? roll("errand") : 0;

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

  // The rest: a jersey, name color or ring. A bot with no picture yet starts with a jersey.
  const kinds = ["avatar", "color", "ring"] as const;
  let kind = kinds[Math.floor(roll("kind") * kinds.length)];
  if (!w.style.avatar && shelf("avatar", w, taste).length > 0) kind = "avatar";
  const item = pick(shelf(kind, w, taste), roll("item"));
  if (!item) return null;
  const wear = { ...w.style, ...item.patch };
  if (same(wear, w.style)) return null;
  if (w.cosmetics.includes(item.id)) return { note: `put on ${item.label}`, wear };
  if (!affordable(item.cost)) return null;
  return {
    note: `bought ${item.label} (${item.cost})`,
    buy: { column: "purchased_cosmetics", item: item.id, cost: item.cost },
    wear,
  };
}
