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
export const CPU_STRATEGY: Record<string, Partial<Record<CpuTier, Strategy>>> = {
  "bidding-war": {
    rookie: { star: -0.401, pace: -0.18, greed: 2.32, plan: true, guess: 0.172 },
    pro: { star: -0.401, pace: -0.18, greed: 2.32, plan: true, guess: 0.172 },
    starter: { star: 0.073, pace: 0.613, greed: 0.76, plan: false, guess: 0.26 },
    "all-star": { star: 0.073, pace: 0.613, greed: 0.76, plan: false, guess: 0.26 },
    superstar: { star: 0.05, pace: -0.22, greed: 1.027, plan: false, guess: 0.458 },
    "hall-of-fame": { star: 0.05, pace: -0.22, greed: 1.027, plan: false, guess: 0.458 },
    legend: { star: 0.073, pace: 0.613, greed: 0.76, plan: false, guess: 0.26 },
  },
  blacktop: {
    rookie: { star: 0.103, pace: 0.119, greed: 0.523, plan: true, guess: 0.211 },
    pro: { star: 0.438, pace: -0.212, greed: 1.246, plan: true, guess: 1.009 },
    starter: { star: -0.277, pace: 0.437, greed: 1.023, plan: true, guess: 0.665 },
    "all-star": { star: 0.268, pace: -0.073, greed: 1.018, plan: true, guess: 0.652 },
    superstar: { star: -0.277, pace: 0.437, greed: 1.023, plan: true, guess: 0.665 },
    "hall-of-fame": { star: 0.268, pace: -0.073, greed: 1.018, plan: true, guess: 0.652 },
    legend: { star: 0.268, pace: -0.073, greed: 1.018, plan: true, guess: 0.652 },
  },
  deficit: {
    rookie: { star: 0.834, pace: -1.148, greed: 0.67, plan: true, guess: 0.305 },
    pro: { star: -0.856, pace: -0.288, greed: 0.716, plan: true, guess: 0.673 },
    starter: { star: 0.251, pace: -0.041, greed: 0.995, plan: true, guess: 0.816 },
    "all-star": { star: -0.661, pace: 0.515, greed: 0.781, plan: true, guess: 0.92 },
    superstar: { star: 0.251, pace: -0.041, greed: 0.995, plan: true, guess: 0.816 },
    "hall-of-fame": { star: -0.661, pace: 0.515, greed: 0.781, plan: true, guess: 0.92 },
    legend: { star: 0.834, pace: -1.148, greed: 0.67, plan: true, guess: 0.305 },
  },
  downhill: {
    rookie: { star: 0.026, pace: -0.304, greed: 1.16, plan: true, guess: 1.008 },
    pro: { star: 1.258, pace: -1.265, greed: 0.58, plan: true, guess: 0.301 },
    starter: { star: -0.662, pace: 0.486, greed: 1.182, plan: false, guess: 0.693 },
    "all-star": { star: 0.026, pace: -0.304, greed: 1.16, plan: true, guess: 1.008 },
    superstar: { star: -0.662, pace: 0.486, greed: 1.182, plan: false, guess: 0.693 },
    "hall-of-fame": { star: 0.355, pace: 0.13, greed: 0.817, plan: true, guess: 0.523 },
    legend: { star: 0.355, pace: 0.13, greed: 0.817, plan: true, guess: 0.523 },
  },
  "falling-price": {
    rookie: { star: -0.637, pace: -0.588, greed: 0.684, plan: true, guess: 0.725 },
    pro: { star: 0.732, pace: -1.072, greed: 1.28, plan: true, guess: 0.306 },
    starter: { star: 0.226, pace: 0.362, greed: 0.634, plan: true, guess: 0.32 },
    "all-star": { star: 0.732, pace: -1.072, greed: 1.28, plan: true, guess: 0.306 },
    superstar: { star: -0.637, pace: -0.588, greed: 0.684, plan: true, guess: 0.725 },
    "hall-of-fame": { star: -0.637, pace: -0.588, greed: 0.684, plan: true, guess: 0.725 },
    legend: { star: 0.226, pace: 0.362, greed: 0.634, plan: true, guess: 0.32 },
  },
  "full-gm": {
    rookie: { star: -1.42, pace: -0.893, greed: 0.694, plan: true, guess: 0.253 },
    pro: { star: -1.42, pace: -0.893, greed: 0.694, plan: true, guess: 0.253 },
    starter: { star: -0.504, pace: -0.926, greed: 1.014, plan: true, guess: 0.203 },
    "all-star": { star: 0.94, pace: -0.707, greed: 0.816, plan: true, guess: 1.5 },
    superstar: { star: -1.42, pace: -0.893, greed: 0.694, plan: true, guess: 0.253 },
    "hall-of-fame": { star: -1.42, pace: -0.893, greed: 0.694, plan: true, guess: 0.253 },
    legend: { star: -1.42, pace: -0.893, greed: 0.694, plan: true, guess: 0.253 },
  },
  "luxury-tax": {
    rookie: { star: 0.472, pace: 1.327, greed: 1.169, plan: true, guess: 0.359, reach: 1 },
    pro: { star: -0.271, pace: -0.546, greed: 1.392, plan: false, guess: 0.547, reach: 4 },
    starter: { star: 0.805, pace: -0.152, greed: 0.807, plan: false, guess: 0.52, reach: 6 },
    "all-star": { star: 0.472, pace: 1.327, greed: 1.169, plan: true, guess: 0.359, reach: 1 },
    superstar: { star: 0.805, pace: -0.152, greed: 0.807, plan: false, guess: 0.52, reach: 6 },
    "hall-of-fame": { star: 0.325, pace: -0.142, greed: 1.072, plan: true, guess: 0.71, reach: 8 },
    legend: { star: 0.325, pace: -0.142, greed: 1.072, plan: true, guess: 0.71, reach: 8 },
  },
  mystery: {
    rookie: { star: 0.158, pace: -0.342, greed: 0.737, plan: true, guess: 1.07 },
    pro: { star: -0.507, pace: 0.342, greed: 0.587, plan: false, guess: 1.005 },
    starter: { star: -0.507, pace: 0.342, greed: 0.587, plan: false, guess: 1.005 },
    "all-star": { star: 0.742, pace: -0.719, greed: 1.284, plan: false, guess: 0.306 },
    superstar: { star: 0.158, pace: -0.342, greed: 0.737, plan: true, guess: 1.07 },
    "hall-of-fame": { star: -0.152, pace: 0.062, greed: 1.962, plan: true, guess: 0.44 },
    legend: { star: 0.742, pace: -0.719, greed: 1.284, plan: false, guess: 0.306 },
  },
  nomination: {
    rookie: { star: -0.809, pace: 0.774, greed: 0.659, plan: true, guess: 0.641 },
    pro: { star: 0.644, pace: 0.216, greed: 1.337, plan: true, guess: 0.453 },
    starter: { star: -0.377, pace: 0.407, greed: 1.252, plan: true, guess: 0.477 },
    "all-star": { star: -0.377, pace: 0.407, greed: 1.252, plan: true, guess: 0.477 },
    superstar: { star: -0.377, pace: 0.407, greed: 1.252, plan: true, guess: 0.477 },
    "hall-of-fame": { star: 0.149, pace: 0.199, greed: 0.829, plan: true, guess: 1.016 },
    legend: { star: 0.149, pace: 0.199, greed: 0.829, plan: true, guess: 1.016 },
  },
  "open-book": {
    rookie: { star: -0.003, pace: 0.232, greed: 1.045, plan: true, guess: 1.5 },
    pro: { star: -0.267, pace: -0.379, greed: 0.669, plan: true, guess: 0.531 },
    starter: { star: 0.458, pace: 0.692, greed: 0.507, plan: true, guess: 0.597 },
    "all-star": { star: -0.432, pace: 0.5, greed: 1.083, plan: true, guess: 1 },
    superstar: { star: 0.799, pace: -0.143, greed: 0.602, plan: true, guess: 0.561 },
    "hall-of-fame": { star: -0.267, pace: -0.379, greed: 0.669, plan: true, guess: 0.531 },
    legend: { star: -0.432, pace: 0.5, greed: 1.083, plan: true, guess: 1 },
  },
  "package-deal": {
    rookie: { star: -0.759, pace: 0.693, greed: 1.113, plan: true, guess: 1.003 },
    pro: { star: -0.759, pace: 0.693, greed: 1.113, plan: true, guess: 1.003 },
    starter: { star: 0.611, pace: 0.628, greed: 1.257, plan: true, guess: 0.537 },
    "all-star": { star: -0.395, pace: -0.481, greed: 0.985, plan: false, guess: 0.632 },
    superstar: { star: 0.216, pace: -0.127, greed: 0.958, plan: true, guess: 0.504 },
    "hall-of-fame": { star: 0.216, pace: -0.127, greed: 0.958, plan: true, guess: 0.504 },
    legend: { star: -0.395, pace: -0.481, greed: 0.985, plan: false, guess: 0.632 },
  },
  "sealed-list": {
    rookie: { star: -0.25, pace: -0.047, greed: 1.059, plan: true, guess: 0.593 },
    pro: { star: 0.165, pace: -0.709, greed: 1.248, plan: true, guess: 0.411 },
    starter: { star: 0.288, pace: -0.216, greed: 0.71, plan: false, guess: 0.457 },
    "all-star": { star: 0.091, pace: -0.52, greed: 1.38, plan: true, guess: 0.617 },
    superstar: { star: 0.165, pace: -0.709, greed: 1.248, plan: true, guess: 0.411 },
    "hall-of-fame": { star: 0.165, pace: -0.709, greed: 1.248, plan: true, guess: 0.411 },
    legend: { star: 0.288, pace: -0.216, greed: 0.71, plan: false, guess: 0.457 },
  },
  "second-price": {
    rookie: { star: 1.04, pace: -0.228, greed: 1.189, plan: true, guess: 0.281 },
    pro: { star: 1.04, pace: -0.228, greed: 1.189, plan: true, guess: 0.281 },
    starter: { star: -0.132, pace: 0.398, greed: 1.488, plan: false, guess: 0.602 },
    "all-star": { star: -0.132, pace: 0.398, greed: 1.488, plan: false, guess: 0.602 },
    superstar: { star: 1.04, pace: -0.228, greed: 1.189, plan: true, guess: 0.281 },
    "hall-of-fame": { star: -0.132, pace: 0.398, greed: 1.488, plan: false, guess: 0.602 },
    legend: { star: -0.132, pace: 0.398, greed: 1.488, plan: false, guess: 0.602 },
  },
  standard: {
    rookie: { star: 0.242, pace: -0.676, greed: 0.572, plan: true, guess: 0.267 },
    pro: { star: 0.242, pace: -0.676, greed: 0.572, plan: true, guess: 0.267 },
    starter: { star: 0.242, pace: -0.676, greed: 0.572, plan: true, guess: 0.267 },
    "all-star": { star: -0.097, pace: -0.738, greed: 1.055, plan: true, guess: 0.451 },
    superstar: { star: 0.242, pace: -0.676, greed: 0.572, plan: true, guess: 0.267 },
    "hall-of-fame": { star: -0.097, pace: -0.738, greed: 1.055, plan: true, guess: 0.451 },
    legend: { star: -0.097, pace: -0.738, greed: 1.055, plan: true, guess: 0.451 },
  },
  steal: {
    rookie: { star: 0.829, pace: -0.597, greed: 0.643, plan: true, guess: 0.666 },
    pro: { star: -0.012, pace: -0.092, greed: 1.073, plan: true, guess: 0.279 },
    starter: { star: 0.869, pace: 0.396, greed: 1.266, plan: true, guess: 0.464 },
    "all-star": { star: 0.114, pace: 0.097, greed: 1.02, plan: true, guess: 0.26 },
    superstar: { star: -0.012, pace: -0.092, greed: 1.073, plan: true, guess: 0.279 },
    "hall-of-fame": { star: 0.114, pace: 0.097, greed: 1.02, plan: true, guess: 0.26 },
    legend: { star: -0.012, pace: -0.092, greed: 1.073, plan: true, guess: 0.279 },
  },
  "sunk-cost": {
    rookie: { star: 0.017, pace: -0.456, greed: 0.404, plan: true, guess: 0.977 },
    pro: { star: -0.903, pace: 0.244, greed: 0.548, plan: true, guess: 0.314 },
    starter: { star: 0.226, pace: 0.709, greed: 1.25, plan: false, guess: 0.38 },
    "all-star": { star: 0.715, pace: -0.168, greed: 0.881, plan: true, guess: 0.487 },
    superstar: { star: 0.715, pace: -0.168, greed: 0.881, plan: true, guess: 0.487 },
    "hall-of-fame": { star: -0.903, pace: 0.244, greed: 0.548, plan: true, guess: 0.314 },
    legend: { star: 0.715, pace: -0.168, greed: 0.881, plan: true, guess: 0.487 },
  },
  xfactor: {
    rookie: { star: -0.145, pace: -0.465, greed: 0.664, plan: true, guess: 0.561 },
    pro: { star: -0.145, pace: -0.465, greed: 0.664, plan: true, guess: 0.561 },
    starter: { star: 0.728, pace: -0.362, greed: 0.841, plan: true, guess: 0.969 },
    "all-star": { star: 0.49, pace: -0.524, greed: 1.073, plan: true, guess: 0.307 },
    superstar: { star: 0.49, pace: -0.524, greed: 1.073, plan: true, guess: 0.307 },
    "hall-of-fame": { star: -0.145, pace: -0.465, greed: 0.664, plan: true, guess: 0.561 },
    legend: { star: -0.145, pace: -0.465, greed: 0.664, plan: true, guess: 0.561 },
  },
};

/** Each level's list style in each sealed group mode (src/domain/cpu/cpu sealedStyleFor). */
export const SEALED_STRATEGY: Record<
  string,
  Partial<Record<CpuTier, Required<Pick<SealedStyle, "star" | "role" | "scale" | "passBelow">>>>
> = {
  "read-the-room": {
    rookie: { star: 0.401, role: 1.934, scale: 1.031, passBelow: 4.887 },
    pro: { star: 0.401, role: 1.934, scale: 1.031, passBelow: 4.887 },
    starter: { star: 0.401, role: 1.934, scale: 1.031, passBelow: 4.887 },
    "all-star": { star: 0.401, role: 1.934, scale: 1.031, passBelow: 4.887 },
    superstar: { star: 0.401, role: 1.934, scale: 1.031, passBelow: 4.887 },
    "hall-of-fame": { star: 0.957, role: 0.557, scale: 0.551, passBelow: 1.855 },
    legend: { star: 0.957, role: 0.557, scale: 0.551, passBelow: 1.855 },
  },
  "sealed-list": {
    rookie: { star: 0.497, role: 0.644, scale: 0.512, passBelow: 1.164 },
    pro: { star: 1.438, role: 0.754, scale: 0.283, passBelow: 11.447 },
    starter: { star: 1.438, role: 0.754, scale: 0.283, passBelow: 11.447 },
    "all-star": { star: 1.438, role: 0.754, scale: 0.283, passBelow: 11.447 },
    superstar: { star: 1.438, role: 0.754, scale: 0.283, passBelow: 11.447 },
    "hall-of-fame": { star: 1.438, role: 0.754, scale: 0.283, passBelow: 11.447 },
    legend: { star: 1.438, role: 0.754, scale: 0.283, passBelow: 11.447 },
  },
};

/** Each level's strategy in each round-by-round group mode (src/domain/cpu/groupBrain GroupStrategy). */
export const GROUP_STRATEGY: Record<string, Partial<Record<CpuTier, GroupStrategy>>> = {
  "playoff-run": {
    rookie: { greed: 1.682, star: -0.765, cap: 2.098 },
    pro: { greed: 1.234, star: 0.201, cap: 2.542 },
    starter: { greed: 1.173, star: 1, cap: 2.009 },
    "all-star": { greed: 0.939, star: 1.492, cap: 1.561 },
    superstar: { greed: 1.138, star: -0.217, cap: 3.207 },
    "hall-of-fame": { greed: 1.43, star: -0.296, cap: 1.709 },
    legend: { greed: 0.905, star: -0.392, cap: 1.571 },
  },
  "tag-team": {
    rookie: { greed: 1.682, star: -0.765, cap: 2.098 },
    pro: { greed: 1.234, star: 0.201, cap: 2.542 },
    starter: { greed: 1.173, star: 1, cap: 2.009 },
    "all-star": { greed: 0.939, star: 1.492, cap: 1.561 },
    superstar: { greed: 1.138, star: -0.217, cap: 3.207 },
    "hall-of-fame": { greed: 1.43, star: -0.296, cap: 1.709 },
    legend: { greed: 0.905, star: -0.392, cap: 1.571 },
  },
};
