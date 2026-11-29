// Digest of many seeded sealed group drafts: run before and after an engine
// change; identical output = identical behavior.
import playersData from "@/content/players.json";
import { CATEGORIES } from "@/domain/players/categories";
import { createGroupDraft, playBracket, resolveGroupDraft, type GroupLine } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import type { Player } from "@/domain/types";
import { createHash } from "crypto";

const P = playersData as Player[];
const h = createHash("sha256");
let n = 0;
for (const c of CATEGORIES) {
  for (let size = 3; size <= 8; size++) {
    for (let k = 0; k < 4; k++) {
      const { end, results } = withSeed(`gg-${c.id}-${size}-${k}`, () => {
        const start = createGroupDraft(
          c.id,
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
      h.update(JSON.stringify({ s: end.seats, p: end.priority, h: end.history, results }));
      n++;
    }
  }
}
console.log(n, "group drafts digest", h.digest("hex"));
