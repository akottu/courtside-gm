/**
 * How sharp each CPU level is in each mode, 0 (hopeless) to 1 (the brain at
 * its best): see src/domain/cpu/cpuBrain skillAt for what that means in habits.
 * Written by scripts/cpu/cpu-tuning-apply.ts from the CPU arena's results
 * (scripts/cpu/cpu-tune.ts), so each level plays as close to its target rating
 * (Rookie 300 … Legend 2100) as the mode allows.
 */
import type { CpuTier } from "./cpu";

export type SkillTable = Record<CpuTier, number>;

export const CPU_SKILL: Record<string, SkillTable> = {
  blacktop: {
    rookie: 0,
    pro: 0.321,
    starter: 0.421,
    "all-star": 0.517,
    superstar: 0.604,
    "hall-of-fame": 0.749,
    legend: 1,
  },
  deficit: {
    rookie: 0,
    pro: 0.157,
    starter: 0.328,
    "all-star": 0.413,
    superstar: 0.569,
    "hall-of-fame": 0.702,
    legend: 1,
  },
  downhill: {
    rookie: 0,
    pro: 0.181,
    starter: 0.336,
    "all-star": 0.411,
    superstar: 0.572,
    "hall-of-fame": 0.728,
    legend: 1,
  },
  "falling-price": {
    rookie: 0,
    pro: 0.277,
    starter: 0.408,
    "all-star": 0.535,
    superstar: 0.657,
    "hall-of-fame": 0.769,
    legend: 1,
  },
  "full-gm": {
    rookie: 0.214,
    pro: 0.293,
    starter: 0.334,
    "all-star": 0.371,
    superstar: 0.433,
    "hall-of-fame": 0.563,
    legend: 1,
  },
  nomination: {
    rookie: 0,
    pro: 0.305,
    starter: 0.403,
    "all-star": 0.475,
    superstar: 0.603,
    "hall-of-fame": 0.684,
    legend: 1,
  },
  "package-deal": {
    rookie: 0,
    pro: 0.337,
    starter: 0.406,
    "all-star": 0.483,
    superstar: 0.661,
    "hall-of-fame": 0.75,
    legend: 1,
  },
  "sealed-list": {
    rookie: 0,
    pro: 0.503,
    starter: 0.55,
    "all-star": 0.597,
    superstar: 0.713,
    "hall-of-fame": 0.904,
    legend: 1,
  },
  "second-price": {
    rookie: 0,
    pro: 0.303,
    starter: 0.368,
    "all-star": 0.463,
    superstar: 0.595,
    "hall-of-fame": 0.688,
    legend: 1,
  },
  standard: {
    rookie: 0,
    pro: 0.211,
    starter: 0.352,
    "all-star": 0.461,
    superstar: 0.605,
    "hall-of-fame": 0.693,
    legend: 1,
  },
  // Open Book plays like Standard: the CPU always saw the order; now you do too.
  "open-book": {
    rookie: 0,
    pro: 0.211,
    starter: 0.352,
    "all-star": 0.461,
    superstar: 0.605,
    "hall-of-fame": 0.693,
    legend: 1,
  },
  // Steal: Standard's levels until its own arena tuning.
  steal: {
    rookie: 0,
    pro: 0.211,
    starter: 0.352,
    "all-star": 0.461,
    superstar: 0.605,
    "hall-of-fame": 0.693,
    legend: 1,
  },
  // Bidding War: Standard's levels until its own arena tuning.
  "bidding-war": {
    rookie: 0,
    pro: 0.211,
    starter: 0.352,
    "all-star": 0.461,
    superstar: 0.605,
    "hall-of-fame": 0.693,
    legend: 1,
  },
  // Luxury Tax: Standard's levels (each level's reach past the cap is in src/domain/modes/luxuryTax).
  "luxury-tax": {
    rookie: 0,
    pro: 0.211,
    starter: 0.352,
    "all-star": 0.461,
    superstar: 0.605,
    "hall-of-fame": 0.693,
    legend: 1,
  },
  "sunk-cost": {
    rookie: 0,
    pro: 0.232,
    starter: 0.331,
    "all-star": 0.446,
    superstar: 0.57,
    "hall-of-fame": 0.711,
    legend: 1,
  },
  xfactor: {
    rookie: 0,
    pro: 0.292,
    starter: 0.364,
    "all-star": 0.475,
    superstar: 0.64,
    "hall-of-fame": 0.742,
    legend: 1,
  },
};
