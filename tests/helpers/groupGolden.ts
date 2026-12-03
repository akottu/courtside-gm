// Digest of many seeded sealed group drafts: run before and after an engine
// change; identical output = identical behavior.
// The tests play it in parts (./goldenDigest), one test file per part.
// Pinned by tests/unit/group/sealedDraftGolden.part<1-4>.test.ts; run alone: npx tsx tests/helpers/groupGolden.ts
import playersData from "@/content/players.json";
import { CATEGORIES } from "@/domain/players/categories";
import { createGroupDraft, playBracket, resolveGroupDraft, type GroupLine } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import type { CategoryId, Player } from "@/domain/types";
import { goldenMain, type Golden } from "./goldenDigest";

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

// Re-recorded on Nov 25 2026 after deliberate changes since Nov 5: new pools (more
// drafts per run), the ratings passes and the seven CPU bidding styles. Re-recorded Nov 27
// 2026: series luck now depends on the players dealt (src/domain/simulation/luck).
// Re-recorded Nov 28 2026: bracket seeds and series now count team chemistry.
// Re-recorded Nov 30 2026: pool players keep their country, so International-pool drafts
// count same-country chemistry (only that pool's results changed; checked per pool).
// Dec 2 2026: split into four parts (same drafts; together they give the earlier
// all-drafts digest f59af4fa…6f6fac802dfc140adb76c6e96ce9780be, checked from one play-through).
// Dec 3 2026, merge of main: every pool rebuilt from rules as season versions (fb09a4f,
// 4b03aa0, 51a3c78 and the pool commits after) changes all 8 pools' drafts. No rule
// change: checked per pool, the merged code on the old pool data gives the old digests.
// All drafts: e19737a6…1dd661449.
export const GROUP_DRAFT_DIGESTS = [
  "a9de9a3669fffd5efc5a0c44f5e2f56cb2c7fba5a2530cb9db9346b70873e5b7",
  "3161f75f489566d4eceb36e5bfca641dd08e7b40d8b038b0e4955f5e532a21bd",
  "1c29d706cba3d79c68590fc2a5009e633d5eb9c0639a686eb5ee97d96b23005e",
  "f63ece33a077521439050d0ab868399ebbd12e194c2c7f06ea8ebaa97d14cde0",
];

if (require.main === module) goldenMain(groupDrafts, "group drafts");
