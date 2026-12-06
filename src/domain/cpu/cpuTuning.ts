/**
 * How sharp each CPU level is, where a mode needs its own: 0 (hopeless) to 1
 * (the brain at its best); see src/domain/cpu/cpuBrain skillAt for what that
 * means in habits. Every mode now plays the one ladder (src/domain/cpu/cpu
 * CPU_LADDER) and differs in what each level has learned to do there
 * (src/domain/cpu/cpuStrategies), so this is empty; a row here would override
 * the ladder for one mode.
 */
import type { CpuTier } from "./cpu";

export type SkillTable = Record<CpuTier, number>;

export const CPU_SKILL: Record<string, SkillTable> = {};
