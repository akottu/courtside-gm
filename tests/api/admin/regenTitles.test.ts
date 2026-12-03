/**
 * Action: an admin regenerates GM titles (POST /api/admin/regen-titles,
 * body { onlyMissing? }): every player with games gets a new AI title and
 * reason, whatever their stats; with onlyMissing: true, only players with no
 * title yet. Answers how many were updated, failed, had no games…
 *
 * The route goes through every profile in the database, and other API files
 * run at the same time: each test lets the route see only its own players
 * (withView scopes `profiles` to them; the database still answers). The
 * Anthropic API is faked (tests/helpers/outsideServices.ts): it names each
 * player's title after the player. Refusing non-admins is tested in
 * tests/api/guards/admin.test.ts.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { TITLE_SYSTEM_PROMPT } from "@/server/gmTitles";
import { errorOf, post, uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  addGames,
  newAdmin,
  newPlayer,
  profileOf,
  removeAdmins,
  setCurrentBasis,
  viewStack,
  withView,
} from "../../helpers/adminCronApi";
import { FAKE_ANTHROPIC_KEY, withEnv, withFakeAnthropic, type AiRequest } from "../../helpers/outsideServices";

useLocalStack();
viewStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/admin/regen-titles/route"));
});
after(removeAdmins);

interface TitleRow {
  gm_title: string | null;
  gm_title_reason: string | null;
  gm_title_basis: string | null;
  gm_title_updated_at: string | null;
}
const titleOf = (id: string) =>
  profileOf<TitleRow>(id, "gm_title, gm_title_reason, gm_title_basis, gm_title_updated_at");

/** Starting state: a player named `Name tag`, with `games` won games and this title. */
async function gm(name: string, games: number, title: string | null = null): Promise<TestPlayer> {
  const player = await newPlayer(name, { gm_title: title });
  if (games)
    await addGames(Array.from({ length: games }, () => ({ user_id: player.id, played_at: new Date().toISOString() })));
  return player;
}

/** The fake model: "<Name> Title" and a reason, for the GM the prompt names. */
const titleFromPrompt = (req: AiRequest) => `${req.prompt.match(/^GM: (.+)$/m)![1]} Title\nKnown for winning.`;

/** The regenerate call, seeing only `players`' profiles. */
const regen = (admin: TestPlayer, players: TestPlayer[], body: unknown = {}) =>
  withView({ scope: { profiles: ["id", players.map((p) => p.id)] } }, () =>
    POST(post("/api/admin/regen-titles", body, admin)),
  ).then((v) => v.result);

test("an admin regenerates every player's title: players with games get the AI's title and reason, a player without games keeps none", async () => {
  const tag = uniqueTag();
  const admin = await newAdmin();
  const fresh = await gm(`Fresh ${tag}`, 2);
  const titled = await gm(`Titled ${tag}`, 1, `Old ${tag}`);
  const idle = await gm(`Idle ${tag}`, 0);

  const { result: res, requests } = await withFakeAnthropic(titleFromPrompt, () => regen(admin, [fresh, titled, idle]));

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { updated: 2, unchanged: 0, no_games: 1, failed: 0, skipped: 0 });
  assert.deepEqual(requests.map((r) => [r.apiKey, r.system, r.prompt.split("\n")[0]]).sort(), [
    [FAKE_ANTHROPIC_KEY, TITLE_SYSTEM_PROMPT, `GM: Fresh ${tag}`],
    [FAKE_ANTHROPIC_KEY, TITLE_SYSTEM_PROMPT, `GM: Titled ${tag}`],
  ]);
  for (const [player, name] of [
    [fresh, `Fresh ${tag}`],
    [titled, `Titled ${tag}`],
  ] as const) {
    const row = await titleOf(player.id);
    assert.deepEqual([row.gm_title, row.gm_title_reason], [`${name} Title`, "Known for winning."]);
    assert.ok(row.gm_title_basis && row.gm_title_updated_at, `${name}: basis and time recorded`);
  }
  assert.deepEqual(await titleOf(idle.id), {
    gm_title: null,
    gm_title_reason: null,
    gm_title_basis: null,
    gm_title_updated_at: null,
  });
});

test("onlyMissing: true regenerates only players without a title", async () => {
  const tag = uniqueTag();
  const admin = await newAdmin();
  const fresh = await gm(`Fresh ${tag}`, 1);
  const titled = await gm(`Titled ${tag}`, 1, `Old ${tag}`);

  const { result: res, requests } = await withFakeAnthropic(titleFromPrompt, () =>
    regen(admin, [fresh, titled], { onlyMissing: true }),
  );

  assert.deepEqual(await res.json(), { updated: 1, unchanged: 0, no_games: 0, failed: 0, skipped: 0 });
  assert.deepEqual(
    requests.map((r) => r.prompt.split("\n")[0]),
    [`GM: Fresh ${tag}`],
  );
  assert.equal((await titleOf(fresh.id)).gm_title, `Fresh ${tag} Title`);
  assert.equal((await titleOf(titled.id)).gm_title, `Old ${tag}`);
});

test("an AI title another player already has isn't given out: the player keeps no title and it counts as failed", async () => {
  const tag = uniqueTag();
  const admin = await newAdmin();
  const holder = await gm(`Holder ${tag}`, 0, `Taken ${tag}`);
  const fresh = await gm(`Fresh ${tag}`, 1);

  const { result: res } = await withFakeAnthropic(
    () => `Taken ${tag}\nKnown for copying.`,
    () => regen(admin, [holder, fresh]),
  );

  assert.deepEqual(await res.json(), { updated: 0, unchanged: 0, no_games: 1, failed: 1, skipped: 0 });
  const row = await titleOf(fresh.id);
  assert.equal(row.gm_title, null);
  assert.ok(row.gm_title_basis, "the stats are recorded so the same ones aren't retried every night");
  assert.equal((await titleOf(holder.id)).gm_title, `Taken ${tag}`);
});

test("without an Anthropic key the call is refused (500) and no title changes", async () => {
  const tag = uniqueTag();
  const admin = await newAdmin();
  const fresh = await gm(`Fresh ${tag}`, 1);

  const res = await withEnv({ ANTHROPIC_API_KEY: undefined }, () => regen(admin, [fresh]));

  assert.deepEqual(await errorOf(res), { status: 500, error: "ANTHROPIC_API_KEY not set" });
  assert.equal((await titleOf(fresh.id)).gm_title_updated_at, null);
});

test("a player whose stats haven't changed since their title still gets a new one (regenerating is forced)", async () => {
  const tag = uniqueTag();
  const admin = await newAdmin();
  const steady = await gm(`Steady ${tag}`, 1, `Old ${tag}`);
  await setCurrentBasis(steady.id);

  const { result: res } = await withFakeAnthropic(titleFromPrompt, () => regen(admin, [steady]));

  assert.deepEqual(await res.json(), { updated: 1, unchanged: 0, no_games: 0, failed: 0, skipped: 0 });
  assert.equal((await titleOf(steady.id)).gm_title, `Steady ${tag} Title`);
});

test('onlyMissing that isn\'t true ("yes") is read as false: titled players are regenerated too', async () => {
  const tag = uniqueTag();
  const admin = await newAdmin();
  const titled = await gm(`Titled ${tag}`, 1, `Old ${tag}`);

  const { result: res } = await withFakeAnthropic(titleFromPrompt, () =>
    regen(admin, [titled], { onlyMissing: "yes" }),
  );

  assert.deepEqual(await res.json(), { updated: 1, unchanged: 0, no_games: 0, failed: 0, skipped: 0 });
  assert.equal((await titleOf(titled.id)).gm_title, `Titled ${tag} Title`);
});
