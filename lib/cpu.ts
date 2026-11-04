import { ROSTER_SIZE, STARTING_BUDGET, type Player } from "./types";
import { random } from "./rng";

interface CpuBidParams {
  player: Player;
  budget: number;
  slotsRemaining: number;
}

export interface CpuDecision {
  // True passing means the CPU doesn't want this player at all, even for
  // free — distinct from a genuine $0 bid, which still wins if uncontested.
  passed: boolean;
  amount: number;
}

// A 100-rated player is worth ~1.67x the average per-slot budget — this
// keeps the CPU's aggressiveness consistent regardless of STARTING_BUDGET.
const VALUE_MULTIPLIER = (STARTING_BUDGET / ROSTER_SIZE) * 1.667;

export function getCpuBid({ player, budget, slotsRemaining }: CpuBidParams): CpuDecision {
  if (slotsRemaining <= 0) return { passed: true, amount: 0 };
  // Broke isn't a pass — the CPU still auto-bids $0 and can win for free.
  if (budget <= 0) return { passed: false, amount: 0 };

  // One stream per player: in a challenge, the CPU sizes up each player the
  // same way for everyone, whatever order the rounds happen to go in.
  const r = () => random(`cpu:${player.id}`);

  const picksMade = ROSTER_SIZE - slotsRemaining;
  const perSlot = budget / slotsRemaining; // "target spend per remaining slot"

  // Strategic pass: more likely on lower-rated players, and more likely
  // still when budget is tight and the CPU would rather save for later picks.
  let passChance = player.rating < 80 ? 0.2 + r() * 0.1 : 0.05 + r() * 0.05;
  if (perSlot < 1.5) passChance += 0.15;
  if (r() < passChance) return { passed: true, amount: 0 };

  const trueValue = (player.rating / 100) * VALUE_MULTIPLIER;
  const variance = 1 + (r() * 0.9 - 0.35); // roughly 0.65x - 1.55x
  let bid = trueValue * variance;

  // Occasionally the CPU gets emotionally invested and overpays for someone
  // it likes, or gets cold feet and lowballs a player it should know is good.
  let isOverpayImpulse = false;
  if (r() < 0.12) {
    bid *= 1.25 + r() * 0.5; // extra 1.25x-1.75x
    isOverpayImpulse = true;
  } else if (r() < 0.12) {
    bid *= 0.4 + r() * 0.3; // extra 0.4x-0.7x
  }

  // Early-draft discipline: the first couple of picks hold back so there's
  // still real money left to build out the rest of the roster.
  if (picksMade < 2) {
    bid *= 0.55 + r() * 0.15; // roughly 0.55x-0.7x
  }

  // Budget pressure: get conservative when there's little cushion per remaining slot.
  if (perSlot < 2) {
    bid *= perSlot / 2;
  }

  // Soft cap: rarely spend more than 2x the target per-slot amount — except
  // on the rare overpay impulse, which is allowed to blow past it.
  if (!isOverpayImpulse) {
    bid = Math.min(bid, perSlot * 2);
  }

  // Hard cap: never spend more than 40% of remaining budget on one player —
  // unless this is the last slot, where there's nothing left to save for.
  if (slotsRemaining > 1) {
    bid = Math.min(bid, budget * 0.4);
  }

  // Roster need: always keep at least $1 in reserve for every other open slot.
  const maxAffordable = budget - (slotsRemaining - 1) * 1;
  bid = Math.min(bid, maxAffordable);

  bid = Math.max(0, Math.min(bid, budget));
  return { passed: false, amount: Math.round(bid) };
}
