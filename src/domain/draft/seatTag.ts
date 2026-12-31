import type { DraftState, HistoryEntry } from "./draft";
import type { Roster, Side } from "@/domain/types";
import { STARTING_BUDGET } from "@/domain/types";
import { boughtAt } from "@/domain/modes/stockMarket";
import { traitDef } from "@/domain/modes/xfactor";
import { LUX_SOFT_CAP } from "@/domain/modes/luxuryTax";
import { fallingOpenPrice } from "@/domain/modes/fallingPrice";
import { starOf } from "@/domain/modes/oneManShow";
import { lockerRoomBonuses } from "@/domain/modes/lockerRoom";
import { retiringSlot } from "@/domain/modes/survivor";

/** What a Locker Room bonus is, by its id's prefix (src/domain/modes/lockerRoom). */
export type LockerKind =
  "duo" | "rivals" | "teammates" | "era" | "true-five" | "rings" | "clutch" | "anchor" | "bargain" | "cooks";

/**
 * The one thing a seat card's rating plate says about a player in its bottom-left corner, opposite his net: what
 * the mode makes of him, or else how he was won. Null when there's nothing to say, which is most of the time.
 */
export type SeatTag =
  | { kind: "signed-before" }
  | { kind: "retiring" }
  | { kind: "trait"; trait: string; buff: boolean }
  | { kind: "market"; change: number }
  | { kind: "stolen" }
  | { kind: "handed" }
  | { kind: "hinted" }
  | { kind: "nominated" }
  | { kind: "taxed" }
  | { kind: "waited" }
  | { kind: "pair"; pair: number }
  | { kind: "star" }
  | { kind: "locker"; bonus: LockerKind }
  | { kind: "coin-flip" }
  | { kind: "free" };

/** What only the page knows: Rescue Job's players signed before you took over; Survivor's retiring star. */
export interface SeatTagExtras {
  signedBefore?: ReadonlySet<number>;
  retiring?: boolean;
}

/** The sale that put him on `side`'s roster: the last one he went to that side in (a mulligan or steal can follow). */
function saleOf(history: readonly HistoryEntry[], side: Side, playerId: number): HistoryEntry | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (h.player.id !== playerId || h.mulliganed) continue;
    if (h.stolen ? h.stolen.by === side : h.winner === side) return h;
  }
  return null;
}

/** Luxury Tax: whether `side`'s spending had passed the soft cap once it paid for this sale. */
function taxed(history: readonly HistoryEntry[], side: Side, sale: HistoryEntry): boolean {
  let spent = 0;
  for (const h of history) {
    if (h.mulliganed || h.stolen || h.winner !== side) continue;
    spent += h.amountPaid;
    if (h === sale) return spent > LUX_SOFT_CAP;
  }
  return false;
}

/** Falling Price: whether the price had fallen to half its opening or less when he was grabbed. */
function waited(state: Pick<DraftState, "history" | "economyBudget">, sale: HistoryEntry): boolean {
  let user = state.economyBudget ?? STARTING_BUDGET;
  let cpu = user;
  for (const h of state.history) {
    if (h === sale) {
      const open = fallingOpenPrice(user, cpu);
      return open > 0 && h.amountPaid * 2 <= open;
    }
    if (h.winner === "user") user -= h.amountPaid;
    if (h.winner === "cpu") cpu -= h.amountPaid;
  }
  return false;
}

const LOCKER_KINDS: [RegExp, LockerKind][] = [
  [/^duo:/, "duo"],
  [/^rivals:/, "rivals"],
  [/^(season|mates):/, "teammates"],
  [/^era$/, "era"],
  [/^true-five$/, "true-five"],
  [/^rings$/, "rings"],
  [/^clutch$/, "clutch"],
  [/^anchor$/, "anchor"],
  [/^bargain:/, "bargain"],
  [/^cooks$/, "cooks"],
];

/** Locker Room: trouble first (he's one of too many stars), else his biggest bonus. */
function lockerKind(roster: Roster, category: string, playerId: number): LockerKind | null {
  const his = lockerRoomBonuses(roster, category).filter((b) => b.players.includes(playerId));
  const pick = his.find((b) => b.id === "cooks") ?? [...his].sort((a, b) => b.power - a.power)[0];
  if (!pick) return null;
  return LOCKER_KINDS.find(([re]) => re.test(pick.id))?.[1] ?? null;
}

/**
 * The tag for the player in seat `index` of `roster` (the roster as shown: Package Deal's pairs opened up), on
 * `side`. The mode's own tag comes first; a coin flip or a free player only when the mode has nothing to say.
 */
export function seatTag(
  state: DraftState,
  side: Side,
  roster: Roster,
  index: number,
  extras: SeatTagExtras = {},
): SeatTag | null {
  const entry = roster[index];
  if (!entry) return null;
  const id = entry.player.id;
  if (extras.signedBefore?.has(id)) return { kind: "signed-before" };
  if (extras.retiring && side === "user" && retiringSlot(roster) === index) return { kind: "retiring" };
  const trait = state.xfactor?.traits[id];
  const def = trait && traitDef(trait.id);
  if (def) return { kind: "trait", trait: def.id, buff: def.kind === "buff" };
  if (state.market) {
    const bought = boughtAt(state, side, id);
    const change = bought === null ? 0 : entry.player.rating - bought;
    if (change !== 0) return { kind: "market", change };
  }
  const sale = saleOf(state.history, side, id);
  if (sale?.stolen) return { kind: "stolen" };
  // Give and Take: the sale is the pair's (its stand-in's); he's the worse one, handed to the side that lost the bid.
  if (state.history.some((h) => h.given?.worse.id === id && h.winner !== null && h.winner !== side))
    return { kind: "handed" };
  if (sale?.hinted?.includes(side)) return { kind: "hinted" };
  if (sale && sale.nominatedBy === side) return { kind: "nominated" };
  if (sale && state.luxuryTax && taxed(state.history, side, sale)) return { kind: "taxed" };
  if (sale && state.mode === "falling-price" && waited(state, sale)) return { kind: "waited" };
  if (state.packages) {
    const pair = Object.values(state.packages).findIndex(([a, b]) => a.id === id || b.id === id);
    if (pair >= 0) return { kind: "pair", pair };
  }
  if (state.oneManShow && starOf(roster) === entry) return { kind: "star" };
  if (state.lockerRoom) {
    const bonus = lockerKind(roster, state.category, id);
    if (bonus) return { kind: "locker", bonus };
  }
  if (sale?.coinFlip) return { kind: "coin-flip" };
  if (sale?.autoAwarded) return { kind: "free" };
  return null;
}
