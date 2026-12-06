/**
 * What each CPU level has learned works in each mode. Written by
 * scripts/cpu/cpu-tuning-apply.ts from the self-play learners
 * (scripts/cpu/learn-strategies.ts for the drafts, scripts/cpu/sealed-learn.ts
 * for the sealed group lists); a mode with none plays Standard's.
 */
import type { CpuTier, SealedStyle } from "./cpu";
import type { Strategy } from "./cpuBrain";
import type { GroupStrategy } from "./groupBrain";

/** Each level's bidding strategy in each head-to-head mode (src/domain/cpu/cpuBrain Strategy). */
export const CPU_STRATEGY: Record<string, Partial<Record<CpuTier, Strategy>>> = {};

/** Each level's list style in each sealed group mode (src/domain/cpu/cpu sealedStyleFor). */
export const SEALED_STRATEGY: Record<
  string,
  Partial<Record<CpuTier, Required<Pick<SealedStyle, "star" | "role" | "scale" | "passBelow">>>>
> = {};

/** Each level's strategy in each round-by-round group mode (src/domain/cpu/groupBrain GroupStrategy). */
export const GROUP_STRATEGY: Record<string, Partial<Record<CpuTier, GroupStrategy>>> = {};
