/**
 * Shared bid resolution for self-contained game modes (Blacktop, Gauntlet, etc.).
 * Handles true passing (not just $0 bids) with re-queue on mutual pass.
 */
import type { Side } from "./types";

export interface BidResult {
  winner: Side | null; // null = both passed, re-queue
  paid: number;
  userBid: number;
  cpuBid: number;
  userPassed: boolean;
  cpuPassed: boolean;
}

/**
 * Resolve a bid between user and CPU.
 * @param userAmount - user's bid amount, or -1 for a true pass
 * @param cpuBid - CPU's bid amount (0 if CPU passed)
 * @param cpuPassed - whether CPU decided to pass
 * @param tiebreaker - random value 0-1 for breaking ties
 */
export function resolveBid(
  userAmount: number,
  cpuBid: number,
  cpuPassed: boolean,
  tiebreaker: number
): BidResult {
  const userPassed = userAmount < 0;
  const userBid = userPassed ? 0 : userAmount;

  // Both pass → no winner, re-queue
  if (userPassed && cpuPassed) {
    return { winner: null, paid: 0, userBid: 0, cpuBid: 0, userPassed: true, cpuPassed: true };
  }

  // Only user passes → CPU wins at their bid
  if (userPassed) {
    return { winner: "cpu", paid: cpuBid, userBid: 0, cpuBid, userPassed: true, cpuPassed: false };
  }

  // Only CPU passes → user wins at their bid
  if (cpuPassed) {
    return { winner: "user", paid: userBid, userBid, cpuBid: 0, userPassed: false, cpuPassed: true };
  }

  // Both bid — highest wins, ties broken by coinflip
  if (userBid > cpuBid) {
    return { winner: "user", paid: userBid, userBid, cpuBid, userPassed: false, cpuPassed: false };
  }
  if (cpuBid > userBid) {
    return { winner: "cpu", paid: cpuBid, userBid, cpuBid, userPassed: false, cpuPassed: false };
  }

  // Tie — coin flip
  const winner: Side = tiebreaker < 0.5 ? "user" : "cpu";
  return { winner, paid: userBid, userBid, cpuBid, userPassed: false, cpuPassed: false };
}
