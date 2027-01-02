// Golden digest, part 4 of 4: every mode an AI GM plays (playBotGame), two Survivor runs and two rated Standard
// games, each saved row whole. What it pins and its re-record notes: tests/helpers/botGamesGolden.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { partDigest } from "../../helpers/goldenDigest";
import { BOT_GAMES_DIGESTS, botGamesGolden } from "../../helpers/botGamesGolden";

test("the AI GMs' games, part 4 of 4, play and save exactly as recorded (golden digest)", () => {
  assert.equal(partDigest(botGamesGolden, 3), BOT_GAMES_DIGESTS[3]);
});
