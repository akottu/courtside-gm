// Golden digest: 192 seeded sealed group drafts (every game type, 3-8 GMs,
// four bidding styles), drafted and played through the bracket, hashed by
// tests/helpers/groupGolden.ts. Pins resolveGroupDraft and playBracket
// (src/domain/pvp/groupDraft.ts). Played split across processes
// (tests/helpers/shardedDigest.ts); the digest is the same as one process gives.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shardedDigest } from "../../helpers/shardedDigest";

// Re-recorded on Nov 25 2026 after deliberate changes since Nov 5: new pools
// (more drafts per run), the ratings passes and the seven CPU bidding styles.
// Re-recorded Nov 27 2026: series luck now depends on the players dealt (src/domain/simulation/luck).
// Re-recorded Nov 28 2026: bracket seeds and series now count team chemistry.
// Re-recorded Nov 30 2026: pool players keep their country, so International-pool drafts
// count same-country chemistry (only that pool's results changed; checked per pool).
test("192 seeded sealed group drafts play out exactly as recorded (golden digest)", async () => {
  assert.equal(
    await shardedDigest("tests/helpers/groupGolden.ts", "group drafts"),
    "192 group drafts digest f59af4fa1e1a903d8755556625279542f6fac802dfc140adb76c6e96ce9780be",
  );
});
