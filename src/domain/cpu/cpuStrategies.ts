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
    rookie: { star: 0.93, pace: -0.861, greed: 2.5, plan: true, guess: 0.133 },
    pro: { star: -0.475, pace: -0.766, greed: 1, plan: true, guess: 0.244 },
    starter: { star: 0.069, pace: 0.609, greed: 0.532, plan: true, guess: 0.574 },
    "all-star": { star: 1.465, pace: 1.305, greed: 0.602, plan: true, guess: 0.257 },
    superstar: { star: -0.5, pace: 0.003, greed: 0.795, plan: false, guess: 0.371 },
    "hall-of-fame": { star: 0.23, pace: 0.055, greed: 2.078, plan: false, guess: 0.499 },
    legend: { star: 0.219, pace: 1.063, greed: 1.074, plan: false, guess: 0.437 },
  },
  blacktop: {
    rookie: { star: 0.8, pace: 0.374, greed: 1, plan: false, guess: 0.152 },
    pro: { star: 0.099, pace: -1.395, greed: 0.868, plan: true, guess: 1.424 },
    starter: { star: -0.361, pace: 0.441, greed: 0.692, plan: true, guess: 0.72 },
    "all-star": { star: 1.013, pace: 0.336, greed: 0.768, plan: true, guess: 0.814 },
    superstar: { star: -0.76, pace: -0.996, greed: 0.897, plan: true, guess: 0.737 },
    "hall-of-fame": { star: -0.679, pace: 0, greed: 1.164, plan: false, guess: 0.642 },
    legend: { star: -0.124, pace: 0.349, greed: 0.73, plan: true, guess: 0.665 },
  },
  deficit: {
    rookie: { star: 1.148, pace: -1.5, greed: 1.006, plan: true, guess: 0.399 },
    pro: { star: -1.378, pace: -1.063, greed: 0.541, plan: true, guess: 0.493 },
    starter: { star: 0.38, pace: -0.356, greed: 0.846, plan: true, guess: 0.757 },
    "all-star": { star: 0.964, pace: -0.072, greed: 1.067, plan: true, guess: 1.5 },
    superstar: { star: -1.424, pace: -0.235, greed: 0.794, plan: true, guess: 1.135 },
    "hall-of-fame": { star: -0.604, pace: 0, greed: 1.15, plan: true, guess: 0.7 },
    legend: { star: 1.5, pace: -0.171, greed: 0.732, plan: true, guess: 0.285 },
  },
  downhill: {
    rookie: { star: 1.5, pace: -0.669, greed: 1.675, plan: true, guess: 0.783 },
    pro: { star: 0.34, pace: -1.5, greed: 0.456, plan: true, guess: 0.26 },
    starter: { star: -0.326, pace: 0.634, greed: 0.9, plan: true, guess: 0.317 },
    "all-star": { star: 0.922, pace: -0.696, greed: 2.5, plan: true, guess: 0.875 },
    superstar: { star: -1.014, pace: 0.063, greed: 1.502, plan: false, guess: 0.806 },
    "hall-of-fame": { star: 0.63, pace: 0.01, greed: 1.309, plan: true, guess: 0.624 },
    legend: { star: -0.725, pace: 0.662, greed: 0.758, plan: false, guess: 0.263 },
  },
  "falling-price": {
    rookie: { star: 1.179, pace: -0.106, greed: 1.196, plan: false, guess: 1.134 },
    pro: { star: -0.104, pace: -1.17, greed: 0.744, plan: true, guess: 0.348 },
    starter: { star: -0.108, pace: 0.059, greed: 0.9, plan: true, guess: 0.445 },
    "all-star": { star: 0.9, pace: -1.391, greed: 2.129, plan: true, guess: 0.386 },
    superstar: { star: -1.045, pace: -1.034, greed: 0.538, plan: false, guess: 0.707 },
    "hall-of-fame": { star: -0.603, pace: 0, greed: 1.15, plan: true, guess: 0.988 },
    legend: { star: 0.995, pace: 0.437, greed: 0.453, plan: true, guess: 0.259 },
  },
  "full-gm": {
    rookie: { star: 0.8, pace: -0.11, greed: 1, plan: true, guess: 0.288 },
    pro: { star: -1.5, pace: -0.979, greed: 0.487, plan: true, guess: 0.238 },
    starter: { star: -0.4, pace: -1.366, greed: 0.9, plan: true, guess: 0.159 },
    "all-star": { star: 0.9, pace: -0.166, greed: 0.704, plan: true, guess: 0.998 },
    superstar: { star: -1.354, pace: -1.375, greed: 0.693, plan: true, guess: 0.211 },
    "hall-of-fame": { star: -1.416, pace: 0.061, greed: 1.15, plan: true, guess: 0.259 },
    legend: { star: -0.699, pace: -0.297, greed: 0.697, plan: true, guess: 0.309 },
  },
  "luxury-tax": {
    rookie: { star: 1.5, pace: 1.5, greed: 1.339, plan: true, guess: 0.489, reach: 1 },
    pro: { star: -0.413, pace: -0.868, greed: 0.845, plan: true, guess: 0.454, reach: 4 },
    starter: { star: 0.234, pace: 0.211, greed: 0.761, plan: true, guess: 0.499, reach: 8 },
    "all-star": { star: 0.9, pace: 0.757, greed: 1.278, plan: true, guess: 0.279, reach: 1 },
    superstar: { star: -0.581, pace: 0.683, greed: 1.056, plan: false, guess: 0.653, reach: 6 },
    "hall-of-fame": { star: 0.253, pace: 0, greed: 1.939, plan: true, guess: 0.435, reach: 13 },
    legend: { star: 0.548, pace: -0.257, greed: 0.842, plan: true, guess: 1.195, reach: 6 },
  },
  mystery: {
    rookie: { star: 1.093, pace: 0.38, greed: 1.182, plan: false, guess: 1.5 },
    pro: { star: -1.423, pace: -0.7, greed: 0.58, plan: false, guess: 0.594 },
    starter: { star: -0.245, pace: 0.099, greed: 0.467, plan: true, guess: 0.872 },
    "all-star": { star: 1.052, pace: -1.084, greed: 1.718, plan: true, guess: 0.39 },
    superstar: { star: -0.757, pace: -0.741, greed: 0.638, plan: true, guess: 0.844 },
    "hall-of-fame": { star: -0.401, pace: 0.81, greed: 1.15, plan: false, guess: 0.252 },
    legend: { star: 0.923, pace: -0.786, greed: 1.29, plan: true, guess: 0.286 },
  },
  nomination: {
    rookie: { star: 1.164, pace: 0.565, greed: 1, plan: true, guess: 0.484 },
    pro: { star: -0.268, pace: -0.991, greed: 0.875, plan: true, guess: 0.405 },
    starter: { star: 0.4, pace: 0.76, greed: 0.812, plan: true, guess: 0.652 },
    "all-star": { star: 1.011, pace: -0.281, greed: 0.954, plan: true, guess: 0.574 },
    superstar: { star: -1.5, pace: -0.001, greed: 1.849, plan: true, guess: 0.424 },
    "hall-of-fame": { star: 0.258, pace: 0, greed: 1.422, plan: true, guess: 1.251 },
    legend: { star: -0.17, pace: -0.173, greed: 1.019, plan: true, guess: 1.126 },
  },
  "one-man-show": {
    rookie: { star: 1.412, pace: 0.505, greed: 1, plan: true, guess: 0.831, oppStar: -0.292, oppGreed: 0.979 },
    pro: { star: -0.346, pace: -0.82, greed: 0.673, plan: true, guess: 0.519, oppStar: 0.002, oppGreed: 0.714 },
    starter: { star: 0.256, pace: 0.979, greed: 0.723, plan: true, guess: 0.207, oppStar: 0.721, oppGreed: 0.912 },
    "all-star": { star: 0.979, pace: -1.448, greed: 0.778, plan: true, guess: 0.306, oppStar: 0.625, oppGreed: 1.538 },
    superstar: { star: -0.5, pace: -0.286, greed: 0.73, plan: false, guess: 1.096, oppStar: -0.009, oppGreed: 1.577 },
    "hall-of-fame": {
      star: 0.331,
      pace: 0.325,
      greed: 1.15,
      plan: false,
      guess: 1.198,
      oppStar: -0.26,
      oppGreed: 0.439,
    },
    legend: { star: 0.868, pace: -0.285, greed: 1.407, plan: false, guess: 1.193, oppStar: 1.095, oppGreed: 0.482 },
  },
  "open-book": {
    rookie: { star: 0.8, pace: 0.766, greed: 1.556, plan: false, guess: 0.5 },
    pro: { star: -1.111, pace: -0.986, greed: 0.449, plan: true, guess: 0.626 },
    starter: { star: 0.077, pace: 1.5, greed: 0.448, plan: true, guess: 0.288 },
    "all-star": { star: 1.107, pace: 0.693, greed: 0.911, plan: true, guess: 0.967 },
    superstar: { star: -0.5, pace: 0.214, greed: 0.897, plan: true, guess: 0.849 },
    "hall-of-fame": { star: -0.188, pace: 0, greed: 1.183, plan: true, guess: 0.407 },
    legend: { star: -0.75, pace: 1.016, greed: 0.458, plan: true, guess: 0.516 },
  },
  "package-deal": {
    rookie: { star: 0.8, pace: 0.852, greed: 1.185, plan: true, guess: 0.777 },
    pro: { star: -1.5, pace: -1.5, greed: 0.779, plan: true, guess: 1.275 },
    starter: { star: 0.054, pace: 1.478, greed: 0.9, plan: true, guess: 0.791 },
    "all-star": { star: 0.92, pace: 0.152, greed: 1.024, plan: true, guess: 0.478 },
    superstar: { star: -0.5, pace: -0.39, greed: 1.007, plan: true, guess: 1.285 },
    "hall-of-fame": { star: 0.043, pace: 0.151, greed: 1.171, plan: false, guess: 0.18 },
    legend: { star: -0.214, pace: -0.667, greed: 0.759, plan: false, guess: 0.459 },
  },
  "sealed-list": {
    rookie: { star: 0.8, pace: -0.787, greed: 1.083, plan: true, guess: 0.502 },
    pro: { star: 0.134, pace: -0.87, greed: 0.946, plan: true, guess: 0.443 },
    starter: { star: 0.054, pace: -0.196, greed: 0.491, plan: true, guess: 0.537 },
    "all-star": { star: 1.423, pace: -1.5, greed: 1.287, plan: true, guess: 0.808 },
    superstar: { star: -0.5, pace: -0.121, greed: 1.228, plan: false, guess: 0.34 },
    "hall-of-fame": { star: -0.307, pace: 0, greed: 1.15, plan: false, guess: 0.555 },
    legend: { star: 0.352, pace: 0.129, greed: 0.539, plan: false, guess: 0.444 },
  },
  "second-price": {
    rookie: { star: 1.33, pace: -0.82, greed: 1.259, plan: true, guess: 0.171 },
    pro: { star: 1.12, pace: -1.384, greed: 1, plan: false, guess: 0.386 },
    starter: { star: 0.078, pace: 0.096, greed: 0.705, plan: true, guess: 0.969 },
    "all-star": { star: 1.5, pace: -0.273, greed: 1.198, plan: true, guess: 0.818 },
    superstar: { star: -0.74, pace: -0.899, greed: 1.89, plan: false, guess: 0.451 },
    "hall-of-fame": { star: -0.524, pace: 0.091, greed: 1.653, plan: false, guess: 0.629 },
    legend: { star: 0.275, pace: 0.184, greed: 1.173, plan: false, guess: 0.686 },
  },
  standard: {
    rookie: { star: 1.425, pace: -1.097, greed: 1.453, plan: true, guess: 0.186, oppStar: 1.214, oppGreed: 0.579 },
    pro: { star: 0.968, pace: -1.278, greed: 0.596, plan: true, guess: 1.383, oppStar: -0.121, oppGreed: 1.275 },
    starter: { star: 0.089, pace: -0.546, greed: 0.9, plan: true, guess: 0.115, oppStar: -0.5, oppGreed: 0.445 },
    "all-star": { star: 1.315, pace: -0.576, greed: 0.4, plan: true, guess: 0.624, oppStar: 0.191, oppGreed: 0.626 },
    superstar: { star: -1.295, pace: 0.001, greed: 0.824, plan: true, guess: 0.239, oppStar: -0.356, oppGreed: 1.231 },
    "hall-of-fame": {
      star: -0.469,
      pace: 0.144,
      greed: 1.214,
      plan: true,
      guess: 0.687,
      oppStar: -0.307,
      oppGreed: 1.178,
    },
    legend: { star: 0.687, pace: -0.972, greed: 1.02, plan: true, guess: 0.438, oppStar: -0.395, oppGreed: 0.992 },
  },
  steal: {
    rookie: { star: 0.8, pace: -0.247, greed: 1, plan: true, guess: 0.585 },
    pro: { star: -1.037, pace: -0.7, greed: 0.732, plan: true, guess: 0.374 },
    starter: { star: 0.389, pace: 0.305, greed: 0.495, plan: true, guess: 0.335 },
    "all-star": { star: 0.9, pace: -0.05, greed: 0.705, plan: true, guess: 0.147 },
    superstar: { star: -0.5, pace: 0.26, greed: 1.427, plan: true, guess: 0.297 },
    "hall-of-fame": { star: 0.114, pace: 0.097, greed: 1.15, plan: true, guess: 0.26 },
    legend: { star: -0.786, pace: 0.437, greed: 1.221, plan: true, guess: 0.288 },
  },
  "sunk-cost": {
    rookie: { star: 1.485, pace: -0.863, greed: 1.299, plan: false, guess: 0.851 },
    pro: { star: -0.616, pace: -1.108, greed: 0.409, plan: true, guess: 0.531 },
    starter: { star: -0.006, pace: 0.809, greed: 0.884, plan: true, guess: 0.452 },
    "all-star": { star: 1.173, pace: -0.093, greed: 1.019, plan: true, guess: 0.458 },
    superstar: { star: -0.5, pace: -0.07, greed: 1.265, plan: true, guess: 0.998 },
    "hall-of-fame": { star: 0.169, pace: 0.016, greed: 1.165, plan: false, guess: 0.228 },
    legend: { star: 0.898, pace: 0.579, greed: 0.831, plan: true, guess: 0.278 },
  },
  xfactor: {
    rookie: { star: 0.83, pace: -0.32, greed: 1.175, plan: true, guess: 0.401 },
    pro: { star: -0.631, pace: -1.004, greed: 0.774, plan: true, guess: 0.408 },
    starter: { star: 0.4, pace: -1.042, greed: 0.9, plan: true, guess: 1.311 },
    "all-star": { star: 1.162, pace: -1.176, greed: 1.356, plan: true, guess: 0.241 },
    superstar: { star: -0.5, pace: -0.997, greed: 1.458, plan: true, guess: 0.291 },
    "hall-of-fame": { star: -0.308, pace: 0.226, greed: 1.287, plan: false, guess: 0.43 },
    legend: { star: 0.874, pace: -0.636, greed: 0.825, plan: false, guess: 1.361 },
  },
};

/** Each level's list style in each sealed group mode (src/domain/cpu/cpu sealedStyleFor). */
export const SEALED_STRATEGY: Record<
  string,
  Partial<Record<CpuTier, Required<Pick<SealedStyle, "star" | "role" | "scale" | "passBelow">>>>
> = {
  "read-the-room": {
    rookie: { star: 1.936, role: 2.5, scale: 1.359, passBelow: 10.175 },
    pro: { star: 0.568, role: 2.223, scale: 0.9, passBelow: 1.939 },
    starter: { star: 0.8, role: 0.9, scale: 0.787, passBelow: 0 },
    "all-star": { star: 3, role: 0.6, scale: 2.5, passBelow: 12.524 },
    superstar: { star: 0.3, role: 1.785, scale: 0.719, passBelow: 0 },
    "hall-of-fame": { star: 1.018, role: 0.259, scale: 1.149, passBelow: 0 },
    legend: { star: 0.988, role: 0.229, scale: 0.25, passBelow: 0 },
  },
  "sealed-list": {
    rookie: { star: 1.5, role: 0.591, scale: 1, passBelow: 0 },
    pro: { star: 1.099, role: 0.243, scale: 0.401, passBelow: 12.799 },
    starter: { star: 1.4, role: 1.4, scale: 0.735, passBelow: 3.27 },
    "all-star": { star: 1.69, role: 0.379, scale: 0.26, passBelow: 0.631 },
    superstar: { star: 1.2, role: 2.5, scale: 0.25, passBelow: 0 },
    "hall-of-fame": { star: 0.631, role: 1.866, scale: 1.1, passBelow: 12.158 },
    legend: { star: 1.845, role: 0.305, scale: 0.368, passBelow: 19.851 },
  },
};

/** Each level's strategy in each round-by-round group mode (src/domain/cpu/groupBrain GroupStrategy). */
export const GROUP_STRATEGY: Record<string, Partial<Record<CpuTier, GroupStrategy>>> = {
  "playoff-run": {
    rookie: { star: 0.6, greed: 1.404, cap: 2.519 },
    pro: { star: 0.85, greed: 1, cap: 1.789 },
    starter: { star: 0.4, greed: 0.714, cap: 2.252 },
    "all-star": { star: 1.451, greed: 0.973, cap: 5 },
    superstar: { star: -0.499, greed: 1.131, cap: 3.046 },
    "hall-of-fame": { star: 0.033, greed: 1.414, cap: 1.96 },
    legend: { star: 0.061, greed: 2.144, cap: 1.127 },
  },
  "tag-team": {
    rookie: { star: 0.6, greed: 1.404, cap: 2.519 },
    pro: { star: 0.85, greed: 1, cap: 1.789 },
    starter: { star: 0.4, greed: 0.714, cap: 2.252 },
    "all-star": { star: 1.451, greed: 0.973, cap: 5 },
    superstar: { star: -0.499, greed: 1.131, cap: 3.046 },
    "hall-of-fame": { star: 0.033, greed: 1.414, cap: 1.96 },
    legend: { star: 0.061, greed: 2.144, cap: 1.127 },
  },
};
