/**
 * How a CPU plays Mystery: it knows only what a person would.
 *
 *  - The pool's name, so who might be in it (every player in that pool), and
 *    everyone already revealed: won, handed over or passed back.
 *  - The hints it bought itself, with its own money, on the player up now.
 *
 * So the player up for bid is, to the CPU, "someone from this pool matching
 * my hints" (rated at their average), and the players still to come are
 * imagined as a typical spread of the pool's unrevealed players. The brain
 * (src/domain/cpu/cpuBrain) then bids as in Standard on that picture of the draft.
 *
 * Buying hints: the sharper levels buy the tier ($2) when the player could
 * be anything and they have money to spare ($4 kept back per open spot), and
 * the exact rating ($3) if he's in the pool's top tier; beginners now and then
 * buy a cheap hint that tells them little. In testing (blind CPU against the
 * same CPU without hints, 200 drafts), a Legend buying this way won 55% and
 * spent about $4 a draft; buying more freely cost the middle levels games.
 */
import type { DraftState } from "@/domain/draft/draft";
import { HINT_COSTS, revealHint, type HintType } from "@/domain/modes/mystery";
import { getPool } from "@/domain/players/pools";
import { getTier, TIERS } from "@/domain/players/tiers";
import type { Player, RosterEntry, Side } from "@/domain/types";

/** One side's hints in a Mystery draft: on which player, and what it has spent on hints so far. */
export interface MysterySide {
  playerId: number | null;
  hints: HintType[];
  spent: number;
}
export type MysteryHints = Record<Side, MysterySide>;

export const isMysteryDraft = (s: Pick<DraftState, "mode">) => s.mode === "mystery";

const NONE: MysterySide = { playerId: null, hints: [], spent: 0 };

/** The hints this side holds on the player up now (none once a new player comes up). */
export function hintsHeld(s: DraftState, side: Side): HintType[] {
  const m = s.mysteryHints?.[side];
  return m && s.currentPlayer && m.playerId === s.currentPlayer.id ? m.hints : [];
}

/** Every player a person in the draft has seen: on a roster, handed over, or in the history. */
export function revealedIds(s: DraftState): Set<number> {
  const ids = new Set<number>();
  const add = (e: RosterEntry | null) => e && ids.add(e.player.id);
  s.userRoster.forEach(add);
  s.cpuRoster.forEach(add);
  add(s.pendingEntry);
  if (s.autoAward) ids.add(s.autoAward.player.id);
  for (const h of s.history) ids.add(h.player.id);
  return ids;
}

/** Who an unseen player might be: everyone in the pool not seen yet. */
function unseen(s: DraftState): Player[] {
  const seen = revealedIds(s);
  const left = getPool(s.category).filter((p) => !seen.has(p.id));
  return left.length > 0 ? left : getPool(s.category);
}

/** The candidates that match what these hints say about `real`. */
export function matching(cands: Player[], real: Player, hints: HintType[]): Player[] {
  let out = cands;
  for (const h of hints) {
    const want = revealHint(real, h);
    out = out.filter((p) => {
      const got = revealHint(p, h);
      if (h === "rating") return got.rating === want.rating;
      if (h === "tier") return got.tier === want.tier;
      if (h === "position") return got.position === want.position;
      if (h === "era") return got.era === want.era;
      return got.team === want.team;
    });
  }
  return out.length > 0 ? out : cands;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const spread = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

function hashOf(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/** The player up now as the CPU pictures him: the matching candidates' average, with whatever the hints told it. */
function believed(real: Player, cands: Player[], hints: HintType[]): Player {
  const fits = matching(cands, real, hints);
  const facts = hints.reduce((acc, h) => ({ ...acc, ...revealHint(real, h) }), {} as ReturnType<typeof revealHint>);
  // Its most likely position, unless it bought the position.
  const counts = new Map<string, number>();
  for (const p of fits) counts.set(p.positions[0], (counts.get(p.positions[0]) ?? 0) + 1);
  const likely = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "SF";
  return {
    ...real,
    name: "Mystery Player",
    rating: facts.rating ?? Math.round(mean(fits.map((p) => p.rating)) * 10) / 10,
    positions: facts.position ? real.positions : [likely],
    era: facts.era ?? "",
    teams: facts.team ? [facts.team] : [],
    accolades: [],
    categories: [],
  };
}

/**
 * The draft as `side` can know it in Mystery (from the CPU side's point of
 * view: pass a flipped state for the other side). Players already seen stay
 * as they are; the one up now is pictured from its hints; the rest still to
 * come are a typical spread of the pool's unseen players.
 */
export function mysteryView(s: DraftState, key: string): DraftState {
  const seen = revealedIds(s);
  const cands = unseen(s);
  const sorted = [...cands].sort((a, b) => a.rating - b.rating);
  const hidden = (p: Player) => !seen.has(p.id);
  const upcoming = [...s.queue, ...(s.reservePool ?? [])].filter(hidden);
  // Spread the unseen ones over the pool's quantiles, in an order that has nothing to do with who they are.
  const order = [...upcoming].sort((a, b) => hashOf(`${key}:${a.id}`) - hashOf(`${key}:${b.id}`));
  const imagined = new Map<number, Player>();
  order.forEach((p, i) => {
    const like = sorted[Math.min(sorted.length - 1, Math.floor(((i + 0.5) / order.length) * sorted.length))];
    imagined.set(p.id, { ...like, id: p.id, name: "Mystery Player", poolRatings: undefined });
  });
  const see = (p: Player) => imagined.get(p.id) ?? p;
  const now = s.currentPlayer;
  return {
    ...s,
    currentPlayer: now && hidden(now) ? believed(now, cands, hintsHeld(s, "cpu")) : now,
    queue: s.queue.map(see),
    ...(s.reservePool ? { reservePool: s.reservePool.map(see) } : {}),
  };
}

/** How the sharper levels decide on hints (tested in scripts/cpu/mystery-hints.ts). */
export const HINT_POLICY = {
  /** Buy the tier only when the matching players' ratings spread at least this much (one standard deviation). */
  tierSpread: 3,
  /** Money kept back per open spot after a hint. */
  keepPerSlot: 4,
  /** Buy the exact rating once the tier says he's in the pool's top tier. */
  ratingAtTop: true,
  /** ...and only when the players he could be spread at least this much (one standard deviation). */
  ratingSpread: 1,
  /** Buy the tier only on players up while at least this share of the budget is left. */
  minBudgetShare: 0,
};

/**
 * Which hints this side buys on the player up now, one at a time (each
 * answer can change whether the next is worth it). `sharpness` is the CPU
 * level's sharpness (0–1, src/domain/cpu/cpuBrain); `roll` gives beginners their whims.
 */
export function chooseHints(s: DraftState, side: Side, sharpness: number, roll: (k: string) => number): HintType[] {
  const real = s.currentPlayer;
  if (!real || revealedIds(s).has(real.id)) return [];
  const budget = side === "cpu" ? s.cpuBudget : s.userBudget;
  const open = (side === "cpu" ? s.cpuRoster : s.userRoster).filter((e) => !e).length;
  if (open === 0) return [];
  const held = new Set(s.mysteryHints?.[side]?.playerId === real.id ? s.mysteryHints[side].hints : []);
  const cands = unseen(s);
  const bought: HintType[] = [];
  let left = budget;
  const can = (h: HintType, keep: number) => !held.has(h) && left - HINT_COSTS[h] >= keep;
  const buy = (h: HintType) => {
    bought.push(h);
    held.add(h);
    left -= HINT_COSTS[h];
  };

  if (sharpness < 0.35) {
    // A beginner sometimes pays for a hint that tells it little.
    const whim = (0.6 * (0.35 - sharpness)) / 0.35;
    if (roll("whim") < whim) {
      const cheap = (["position", "era", "team"] as HintType[])[Math.floor(roll("which") * 3)];
      if (can(cheap, 2)) buy(cheap);
    }
    return bought;
  }

  // Worth knowing only when the player could be anyone and there's money to act on it.
  const keep = Math.max(3, open * HINT_POLICY.keepPerSlot);
  const start = s.economyBudget ?? 25;
  if (
    budget >= HINT_POLICY.minBudgetShare * start &&
    spread(matching(cands, real, Array.from(held)).map((p) => p.rating)) >= HINT_POLICY.tierSpread &&
    can("tier", keep)
  )
    buy("tier");
  if (HINT_POLICY.ratingAtTop && held.has("tier")) {
    // In the pool's top tier: worth paying to know exactly how good. A top tier whose
    // players all share one rating (the 99s, in Galaxy) is already exact from the tier
    // hint, so the top tier that counts is the highest one whose ratings differ.
    const best = topVariedTier(cands.map((p) => p.rating));
    const tier = getTier(real.rating).name;
    const fits = matching(cands, real, Array.from(held));
    if (tier === best && spread(fits.map((p) => p.rating)) >= HINT_POLICY.ratingSpread && can("rating", keep + 2))
      buy("rating");
  }
  return bought;
}

/** The highest tier holding two or more different ratings (else the highest tier there is). */
function topVariedTier(ratings: number[]): string {
  const seen = new Map<string, Set<number>>();
  for (const r of ratings) {
    const name = getTier(r).name;
    seen.set(name, (seen.get(name) ?? new Set<number>()).add(r));
  }
  const varied = TIERS.find((t) => (seen.get(t.name)?.size ?? 0) >= 2);
  return varied?.name ?? getTier(Math.max(...ratings)).name;
}

/** Pays for the hints and records them (they belong to this player only). */
export function withHints(s: DraftState, side: Side, hints: HintType[]): DraftState {
  const real = s.currentPlayer;
  if (!real || hints.length === 0) return s;
  const cost = hints.reduce((sum, h) => sum + HINT_COSTS[h], 0);
  const all = s.mysteryHints ?? { user: NONE, cpu: NONE };
  const mine = all[side];
  const held = mine.playerId === real.id ? mine.hints : [];
  return {
    ...s,
    ...(side === "cpu" ? { cpuBudget: s.cpuBudget - cost } : { userBudget: s.userBudget - cost }),
    mysteryHints: { ...all, [side]: { playerId: real.id, hints: [...held, ...hints], spent: mine.spent + cost } },
  };
}

/** What a side has spent on hints over the whole draft. */
export const hintSpend = (s: DraftState, side: Side): number => s.mysteryHints?.[side]?.spent ?? 0;
