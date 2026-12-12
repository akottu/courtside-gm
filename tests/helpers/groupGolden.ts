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
// Dec 4 2026: close teams' series odds now follow the luck curve instead of ~0.54
// for the side with home court (luckyStrengths), so bracket series change. Only that:
// with the old luckyStrengths the old digests come back. All drafts: 5a161937…50cf8ac3.
// Dec 12 2026: Michael Jordan's 1992 and 1996 seasons rated 99 (were 98), a pool-data
// change only; part 2 changes. All drafts: 071f5af3…1aad68f3.
// Dec 12 2026: five more 99s (Shaq 2000, Bird 1986, LeBron 2016, Wilt 1967, Hakeem 1994;
// were 97 or 98), pool data only; all four parts change. All drafts: 35298646…31df5e30.
// Dec 12 2026: Stephen Curry's 2016 rated 98 (was 96), pool data only. All drafts: 762b2bbb…eb5a89f4.
export const GROUP_DRAFT_DIGESTS = [
  "02e7b58c95b4b0f98df120d7a8ebe721d4b8211524f350ac61a3f01ea8c8ff4b",
  "ce197f505e6f7c88f988ffb33dc720873c867f7648e3c66f74cd356deb58a6ce",
  "c28e1875e6688e49473f67e5a051b5a7561839a6f64452a81c3a01d99d466e87",
  "2916e6090c9350ff02ddc0f1ff24cd3f5148bc9813a507888e1d825fb3239942",
];

if (require.main === module) goldenMain(groupDrafts, "group drafts");
