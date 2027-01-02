/**
 * Golden: every rated mode's setup, strength and series through src/domain/modes/modes.ts, hashed (see
 * goldenDigest.ts). For each mode, pool and seed: the head-to-head draft as dealt (createMatchDraft, and the solo
 * version), both rosters filled from its pool, each side's strength (modeStrength), the series
 * (simulateMatchSeries) and its title. Pinned before the modes moved behind one interface (refactor phase 2), so
 * the move is shown to change nothing.
 *
 *   npx tsx tests/helpers/modeRulesGolden.ts
 *
 * Recorded 2027-01-02, on the code before ModeRules.
 */
import { goldenMain, type Golden } from "./goldenDigest";
import {
  GAME_MODES,
  createMatchDraft,
  createSoloModeDraft,
  modeStrength,
  seriesTitle,
  simulateMatchSeries,
  type GameModeId,
} from "@/domain/modes/modes";
import type { DraftState } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";

export const MODE_RULES_DIGESTS = [
  "07ad7a194f29ed9c33584cba898fe9591f9b639ed0c467baf0a12bc4262f5abc",
  "73878b3ac75d32d88f757f0471c733d2aabdd0b6592a157713445d7a6ade1910",
  "5e7be0709cb2b1444cd72448017c2ddfae0fc6ebc568044cfc8e50992760af4d",
  "24a3055cbc1163691d54b07aec5791990b59c497c20580d7af996096023a269d",
];

interface Job {
  mode: GameModeId;
  pool: string;
  seed: number;
}

const POOLS = ["modern-day", "1990s-stars"];
const SEEDS = [1, 2, 4];

/** JSON with every object's keys sorted: the same state gives the same text, whatever order its keys were set in. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );

/** Both rosters filled in turn from the draft's players, as if every sale went one way then the other. */
function filled(draft: DraftState): DraftState {
  const players = [...draft.queue, ...draft.pool.filter((p) => !draft.queue.some((q) => q.id === p.id))];
  const userRoster = draft.userRoster.map((_, i) => {
    const player = players[2 * i];
    return player ? { player, paid: 1 + (i % 3), userBid: 1 + (i % 3), cpuBid: 0 } : null;
  });
  const cpuRoster = draft.cpuRoster.map((_, i) => {
    const player = players[2 * i + 1];
    return player ? { player, paid: 2, userBid: 0, cpuBid: 2 } : null;
  });
  return { ...draft, userRoster, cpuRoster };
}

export const modeRulesGolden: Golden<Job> = {
  jobs: GAME_MODES.flatMap((m) => POOLS.flatMap((pool) => SEEDS.map((seed) => ({ mode: m.id, pool, seed })))),
  play: ({ mode, pool, seed }) =>
    withSeed(`mode-rules-golden:${mode}:${pool}:${seed}`, () => {
      const draft = createMatchDraft(mode, pool, seed === 4);
      const solo = createSoloModeDraft(mode, pool, "all-star");
      const state = filled(draft);
      const strength = [state.userRoster, state.cpuRoster].map((roster) =>
        modeStrength(mode, roster, pool, state.userBudget, state.packages),
      );
      const series = simulateMatchSeries(mode, state);
      return canonical({ mode, pool, seed, draft, solo, strength, series, title: seriesTitle(mode) });
    }),
};

if (require.main === module) goldenMain(modeRulesGolden, "mode rules");
