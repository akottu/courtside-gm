// Digest of many seeded sealed group drafts: run before and after an engine
// change; identical output = identical behavior.
// The test plays it split across processes (./shardedDigest); the digest is the same.
// Pinned by tests/unit/group/sealedDraftGolden.test.ts; run alone: npx tsx tests/helpers/groupGolden.ts
import playersData from "@/content/players.json";
import { CATEGORIES } from "@/domain/players/categories";
import { createGroupDraft, playBracket, resolveGroupDraft, type GroupLine } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import type { CategoryId, Player } from "@/domain/types";
import { goldenMain, type Golden } from "./shardedDigest";

const P = playersData as Player[];
type Job = { cat: CategoryId; size: number; k: number };

/** One sealed group draft per game type, group size 3-8 and bidding style k, played through the bracket. */
function playGroupDraft({ cat, size, k }: Job): string {
  const { end, results } = withSeed(`gg-${cat}-${size}-${k}`, () => {
    const start = createGroupDraft(
      cat,
      P,
      Array.from({ length: size }, (_, i) => ({ userId: `u${i}`, name: `GM ${i}` })),
    );
    const lists: GroupLine[][] = start.seats.map((_, seat) =>
      start.pool.map((p, i) => {
        const v = (p.rating * 3 + i * 7 + seat * 11 + k) % 13;
        return v < 3 + k
          ? { player_id: p.id, passed: true, amount: 0 }
          : { player_id: p.id, passed: false, amount: k === 3 ? 1 : v % 9 };
      }),
    );
    const end = resolveGroupDraft(start, lists);
    return { end, results: playBracket(end) };
  });
  return JSON.stringify({ s: end.seats, p: end.priority, h: end.history, results });
}

export const groupDrafts: Golden<Job> = {
  jobs: CATEGORIES.flatMap((c) =>
    [3, 4, 5, 6, 7, 8].flatMap((size) => [0, 1, 2, 3].map((k) => ({ cat: c.id, size, k }))),
  ),
  play: playGroupDraft,
};

if (require.main === module) goldenMain(groupDrafts, "group drafts");
