/**
 * Golden: every mode an AI GM plays (src/domain/pvp/botModes.ts playBotGame), hashed (see goldenDigest.ts). For
 * each bot mode, two games: one in a given pool against a Starter in round 1, one in a random pool against a Legend
 * in round 7 (a later Gauntlet tier and Cinderella seed); plus two Survivor runs and two rated Standard games. Each
 * is the saved row, whole. A random pool is drawn with Math.random (pickRandomPool), so each job runs with a
 * Math.random seeded from its own seed. Pinned before the bots' modes moved behind one interface (refactor phase 2), so the
 * move is shown to change nothing.
 *
 *   npx tsx --conditions=react-server tests/helpers/botGamesGolden.ts
 *
 * Recorded 2027-01-02, on the code before BOT_MODE_PLAYS.
 */
import { goldenMain, type Golden } from "./goldenDigest";
import { BOT_MODES } from "@/domain/pvp/botModeKinds";
import { playBotGame } from "@/domain/pvp/botModes";
import { playBotStandardGame, playBotSurvivorRun } from "@/domain/pvp/botPlay";
import type { CpuDifficulty } from "@/domain/cpu/cpu";

export const BOT_GAMES_DIGESTS = [
  "11b0e9ed160dfa96439614ff92b197d45aa5fdbbfb97c613f718be1637bf79a5",
  "daf8a74bf320e7cf432ef8119cd4c3f7c94a794f9978d128c08a42541c71ddd2",
  "198f4a9ea689c902ad50e04e919f36e3c4490ed6154ff56a0bda8bb22b41ad4c",
  "3bfba4f949aecbf933f083dd8a9e85ee78de0ca07de8f1adc366a32c2c9ad0af",
];

type Job =
  | {
      kind: "game";
      mode: (typeof BOT_MODES)[number];
      seed: string;
      round: number;
      opponent: CpuDifficulty;
      pool?: string;
    }
  | { kind: "survivor"; seed: string }
  | { kind: "standard"; seed: string; opponent: CpuDifficulty };

const BOT = "b0100000-0000-0000-0000-00000000golden";

/** JSON with every object's keys sorted: the same row gives the same text, whatever order its keys were set in. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );

/** Runs `fn` with Math.random replaced by a generator seeded from `seed` (a small LCG), then puts it back. */
function withMathRandom<T>(seed: string, fn: () => T): T {
  let state = seed.split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const saved = Math.random;
  Math.random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function playJob(job: Job): string {
  if (job.kind === "survivor") return canonical({ job, run: playBotSurvivorRun(BOT, "all-star", job.seed) });
  if (job.kind === "standard") return canonical({ job, game: playBotStandardGame(BOT, "pro", job.seed, job.opponent) });
  return canonical({ job, game: playBotGame(job.mode, BOT, "all-star", job.seed, job.round, job.opponent, job.pool) });
}

export const botGamesGolden: Golden<Job> = {
  jobs: [
    ...BOT_MODES.flatMap((mode): Job[] => [
      { kind: "game", mode, seed: `bot-golden:${mode}:a`, round: 1, opponent: "starter", pool: "modern-day" },
      { kind: "game", mode, seed: `bot-golden:${mode}:b`, round: 7, opponent: "legend" },
    ]),
    { kind: "survivor", seed: "bot-golden:survivor-run:a" },
    { kind: "survivor", seed: "bot-golden:survivor-run:b" },
    { kind: "standard", seed: "bot-golden:standard:a", opponent: "rookie" },
    { kind: "standard", seed: "bot-golden:standard:b", opponent: "hall-of-fame" },
  ],
  play: (job) => withMathRandom(job.seed, () => playJob(job)),
};

if (require.main === module) goldenMain(botGamesGolden, "bot games");
