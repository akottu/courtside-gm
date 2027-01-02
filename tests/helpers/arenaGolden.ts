/**
 * Golden: the CPU arena's drafts (src/domain/cpu/cpuArena.ts duelDraft), hashed (see goldenDigest.ts). Every arena
 * mode once, a Starter against an All-Star in a pool the seed picks; and the modes with their own round or start
 * (Standard, Mystery, Nomination, Sealed List, Falling Price, Bidding War) again with people's bidder against a
 * Legend. Each is the finished draft, whole. Pinned before the arena's per-mode setup moved behind one table
 * (refactor phase 2), so the move is shown to change nothing; the bots' games through the arena are pinned too
 * (botGamesGolden.ts).
 *
 *   npx tsx tests/helpers/arenaGolden.ts
 *
 * Recorded 2027-01-02, on the code before ARENA_SETUPS.
 */
import { goldenMain, type Golden } from "./goldenDigest";
import { ARENA_MODES, duelDraft, PEOPLE, type ArenaMode, type Contender } from "@/domain/cpu/cpuArena";

export const ARENA_DIGESTS = [
  "2927e44d5a6fbd29ffab45cb3c700320139165e53cb2975539175bd94e272ffb",
  "6a4b45c7c8ae99fc31f75b43aed54fc1e7e0cd6cf15e28e1ad5c55be20030e39",
  "14c132c23303ba93271e215ee4166070dc845dd332448f86307a234686d33845",
  "d7cdb0f32a7f6bf33cfd9ba616605a080c97edb812e2dc18cdf6de4c6ba52dd0",
];

interface Job {
  mode: ArenaMode;
  a: "starter" | "people";
  b: "all-star" | "legend";
}

const OWN_ROUND: ArenaMode[] = ["standard", "mystery", "nomination", "sealed-list", "falling-price", "bidding-war"];
const contender = (c: Job["a"] | Job["b"]): Contender => (c === "people" ? PEOPLE : c);

/** JSON with every object's keys sorted: the same draft gives the same text, whatever order its keys were set in. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => x.localeCompare(y)))
      : v,
  );

export const arenaGolden: Golden<Job> = {
  jobs: [
    ...ARENA_MODES.map((mode): Job => ({ mode, a: "starter", b: "all-star" })),
    ...OWN_ROUND.map((mode): Job => ({ mode, a: "people", b: "legend" })),
  ],
  play: (job) =>
    canonical({
      job,
      draft: duelDraft(job.mode, contender(job.a), contender(job.b), `arena-golden:${job.mode}:${job.a}`),
    }),
};

if (require.main === module) goldenMain(arenaGolden, "arena drafts");
