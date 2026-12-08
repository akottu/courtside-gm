/**
 * How people draft against the CPU, as a bidder the CPU can practise against.
 *
 * Read off real Standard games (people only, Dec 2–7 2026, 200 games; see
 * scripts/cpu/people-fit.ts). People go hard for the two best players dealt,
 * pay fair prices for the next three, and mostly pass on the rest, happy to
 * take them for nothing once the CPU's roster is full:
 *
 *   rank among the ten   avg bid (pass = $0)   passes
 *   1st–2nd                    $5.5               2%
 *   3rd–5th                    $3.2              13%
 *   6th–7th                    $1.4              44%
 *   8th–10th                   $0.5              71%
 *
 * PEOPLE_PLAN holds those numbers (the bid is what they pay when they don't
 * pass); peopleBid plays them with some spread, inside the budget. The CPU
 * levels learn against this bidder as well as each other
 * (scripts/cpu/learn-strategies.ts).
 */
import type { BidAction, DraftState } from "@/domain/draft/draft";
import { random } from "@/domain/rng";

/** By rank among the ten dealt (best first): the last rank in the band, how often they pass, what they bid when they don't. */
export const PEOPLE_PLAN = [
  { through: 1, pass: 0.02, bid: 5.6 },
  { through: 4, pass: 0.13, bid: 3.7 },
  { through: 6, pass: 0.44, bid: 2.5 },
  { through: 9, pass: 0.71, bid: 1.7 },
] as const;

/** How far a bid strays from the band's average (log scale). */
const SPREAD = 0.4;

/**
 * A person's move on the player up, from the "cpu" side of `state` (the arena
 * flips the draft so whoever is moving is the cpu side). Seeded by the game's
 * stream (call it inside withSeed).
 */
export function peopleBid(state: DraftState): BidAction {
  const player = state.currentPlayer;
  const budget = state.cpuBudget;
  const open = state.cpuRoster.filter((e) => !e).length;
  if (!player || open === 0) return { passed: true };
  const rank = [...state.pool].sort((a, b) => b.rating - a.rating).findIndex((p) => p.id === player.id);
  const band = PEOPLE_PLAN.find((b) => rank <= b.through) ?? PEOPLE_PLAN[PEOPLE_PLAN.length - 1];
  const key = `people:${player.id}:${state.history.length}`;
  // The last open spot with this player as good as any left: take him.
  if (random(`${key}:pass`) < band.pass && open > 1) return { passed: true };
  if (budget <= 0) return { passed: false, amount: 0 };
  const u = Math.max(random(`${key}:u`), 1e-9);
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random(`${key}:v`));
  const want = Math.max(1, Math.round(band.bid * Math.exp(SPREAD * z - SPREAD ** 2 / 2)));
  return { passed: false, amount: Math.min(want, budget) };
}

/** A real draft a person played against the CPU: the pool, its order, and their bids (scripts/cpu/people/standard-drafts.json). */
export interface RecordedDraft {
  category: string;
  /** The CPU level they played ("" for an unrated game). */
  tier: string;
  /** Player ids in the order they first came up. */
  order: number[];
  /** Each player's bids in the order they came up ("pass" for a pass). */
  bids: Map<number, (number | "pass")[]>;
}

/** Reads one recorded draft: `player_id:bid` pairs in order, `p` a pass, `a` handed over free. */
export function parseRecordedDraft(category: string, tier: string, seq: string): RecordedDraft {
  const order: number[] = [];
  const bids = new Map<number, (number | "pass")[]>();
  for (const pair of seq.split(",")) {
    const [idText, bid] = pair.split(":");
    const id = Number(idText);
    if (!order.includes(id)) order.push(id);
    if (bid === "a") continue;
    const list = bids.get(id) ?? [];
    list.push(bid === "p" ? "pass" : Number(bid));
    bids.set(id, list);
  }
  return { category, tier, order, bids };
}

/**
 * A person replaying what they actually bid in a recorded draft: each time a
 * player comes up, their next recorded bid on him (inside the budget they have
 * now). Where the record runs out (the CPU's roster filled sooner in the real
 * game, so he went to them free), they bid as people usually do (peopleBid).
 */
export function recordedBidder(draft: RecordedDraft): (view: DraftState) => BidAction {
  const used = new Map<number, number>();
  return (view) => {
    const player = view.currentPlayer;
    if (!player) return { passed: true };
    const k = used.get(player.id) ?? 0;
    const bid = draft.bids.get(player.id)?.[k];
    used.set(player.id, k + 1);
    if (bid === undefined) return peopleBid(view);
    if (bid === "pass") return { passed: true };
    return { passed: false, amount: Math.max(0, Math.min(bid, view.cpuBudget)) };
  };
}
