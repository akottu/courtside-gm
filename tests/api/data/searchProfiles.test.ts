/**
 * Action: a signed-in player searches for other players by name (<PlayerSearch>
 * → useProfileSearch → searchProfiles in src/data/profiles.ts). Runs the real
 * searchProfiles with a real supabase-js client signed in as a player, against
 * the local Supabase stack: real PostgREST reading the real filter, real
 * Postgres, real row-level security.
 *
 * The stack keeps data between runs, so every name carries a tag unique to its
 * test (uniqueTag) and each search includes the tag: a test only ever matches
 * its own players.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { searchProfiles, type ProfileMatch } from "@/data/profiles";
import {
  localPlayerClient,
  localProfileNamed,
  newSignedInPlayer,
  uniqueTag,
  useLocalStack,
  type TestPlayer,
} from "../../helpers/localSupabase";

useLocalStack();

/** The action: `player` searches for `text`, as the app does. */
async function search(player: TestPlayer, text: string, { excludeId = null as string | null, limit = 50 } = {}) {
  return searchProfiles(localPlayerClient(player), text, { excludeId, limit });
}

/** Which of `ids` (in that order) a result holds. */
const found = (results: ProfileMatch[], ids: string[]) => ids.filter((id) => results.some((r) => r.id === id));

// ── Happy path ────────────────────────────────────────────────────────────────

test("a name finds players whose display name or username contains it, ignoring case", async () => {
  const tag = uniqueTag();
  const ids = [
    await localProfileNamed(`${tag}jordan B.`),
    await localProfileNamed("MJ", `${tag}jordan23`),
    await localProfileNamed(`${tag}kobe B.`),
  ];
  const results = await search(await newSignedInPlayer(), `${tag.toUpperCase()}JORDAN`);
  assert.deepEqual(found(results, ids), ids.slice(0, 2));
  assert.equal(results.length, 2);
});

test("a comma, dots and parentheses in the text match themselves", async () => {
  const tag = uniqueTag();
  const ids = [await localProfileNamed(`${tag} Sm, J.(KC)`), await localProfileNamed(`${tag} Sm J KC`)];
  const results = await search(await newSignedInPlayer(), `${tag} Sm, J.(KC)`);
  assert.deepEqual(found(results, ids), ids.slice(0, 1));
});

test("a % in the text matches a literal percent sign, not any characters", async () => {
  const tag = uniqueTag();
  const ids = [await localProfileNamed(`${tag}50% Shooter`), await localProfileNamed(`${tag}500 Shooter`)];
  const results = await search(await newSignedInPlayer(), `${tag}50%`);
  assert.deepEqual(found(results, ids), ids.slice(0, 1));
});

test("an _ in the text matches a literal underscore, not any one character", async () => {
  const tag = uniqueTag();
  const ids = [await localProfileNamed(`${tag}big_man`), await localProfileNamed(`${tag}bigXman`)];
  const results = await search(await newSignedInPlayer(), `${tag}big_m`);
  assert.deepEqual(found(results, ids), ids.slice(0, 1));
});

test("double and single quotes in the text match themselves", async () => {
  const tag = uniqueTag();
  const ids = [
    await localProfileNamed(`${tag} The "Shaq"`),
    await localProfileNamed(`${tag} The Shaq`),
    await localProfileNamed(`${tag} O'Neal`),
  ];
  const player = await newSignedInPlayer();
  assert.deepEqual(found(await search(player, `${tag} The "Shaq"`), ids), ids.slice(0, 1));
  assert.deepEqual(found(await search(player, `${tag} O'Ne`), ids), ids.slice(2));
});

test("a backslash in the text matches one literal backslash", async () => {
  const tag = uniqueTag();
  const ids = [
    await localProfileNamed(`${tag}a\\b`),
    await localProfileNamed(`${tag}ab`),
    await localProfileNamed(`${tag}a\\\\b`),
  ];
  const results = await search(await newSignedInPlayer(), `${tag}a\\b`);
  assert.deepEqual(found(results, ids), ids.slice(0, 1));
});

test("non-Latin text and emoji find the names that contain them", async () => {
  const tag = uniqueTag();
  const ids = [
    await localProfileNamed(`${tag}李小龙`),
    await localProfileNamed(`${tag} Hoops 🏀`),
    await localProfileNamed(`${tag}Lee`),
  ];
  const player = await newSignedInPlayer();
  assert.deepEqual(found(await search(player, `${tag}李小`), ids), ids.slice(0, 1));
  assert.deepEqual(found(await search(player, `${tag} Hoops 🏀`), ids), ids.slice(1, 2));
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("the searcher never sees themselves, even when their name matches", async () => {
  const tag = uniqueTag();
  const me = await newSignedInPlayer();
  const { admin } = useLocalStack();
  await admin
    .from("profiles")
    .update({ display_name: `${tag} Me` })
    .eq("id", me.id);
  const other = await localProfileNamed(`${tag} Other`);
  const results = await search(me, tag, { excludeId: me.id });
  assert.deepEqual(
    results.map((r) => r.id),
    [other],
  );
});

test("the result count is capped at the limit", async () => {
  const tag = uniqueTag();
  for (const n of [1, 2, 3]) await localProfileNamed(`${tag} Player ${n}`);
  const results = await search(await newSignedInPlayer(), tag, { limit: 2 });
  assert.equal(results.length, 2);
  assert.ok(results.every((r) => r.display_name.startsWith(tag)));
});

test("text no one's name contains finds no one", async () => {
  const tag = uniqueTag();
  await localProfileNamed(`${tag} Someone`);
  assert.deepEqual(await search(await newSignedInPlayer(), `${tag}zzqq`), []);
});

test("text that is only % signs finds only names that contain them", async () => {
  const tag = uniqueTag();
  const mine = await localProfileNamed(`${tag}100%% GM`);
  const results = await search(await newSignedInPlayer(), "%%", { limit: 1000 });
  assert.ok(found(results, [mine]).length === 1, "the player named with %% is found");
  assert.deepEqual(
    results.filter((r) => !`${r.display_name} ${r.username ?? ""}`.includes("%%")),
    [],
    "every result contains %%",
  );
});

test("text that is only double quotes finds only names that contain them", async () => {
  const tag = uniqueTag();
  const mine = await localProfileNamed(`${tag} say ""hi""`);
  const results = await search(await newSignedInPlayer(), '""', { limit: 1000 });
  assert.ok(found(results, [mine]).length === 1, 'the player named with "" is found');
  assert.deepEqual(
    results.filter((r) => !`${r.display_name} ${r.username ?? ""}`.includes('""')),
    [],
    'every result contains ""',
  );
});

test("text of asterisks finds only names containing asterisks", async () => {
  const tag = uniqueTag();
  const ids = [await localProfileNamed(`${tag}**Star`), await localProfileNamed(`${tag}xxStar`)];
  const results = await search(await newSignedInPlayer(), `${tag}**`);
  assert.deepEqual(found(results, ids), ids.slice(0, 1));
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a search shorter than two characters after trimming returns no one and sends no request", async () => {
  const player = await newSignedInPlayer();
  let requests = 0;
  const counting: typeof fetch = (...args) => {
    requests++;
    return fetch(...args);
  };
  const client = localPlayerClient(player, counting);
  for (const text of ["", "   ", " j ", "%"]) {
    assert.deepEqual(await searchProfiles(client, text, { excludeId: null, limit: 10 }), [], JSON.stringify(text));
  }
  assert.equal(requests, 0);
});

test("text full of filter syntax matches only a name containing all of it, and very long text still runs", async () => {
  const tag = uniqueTag();
  const syntax = "Ab,(%_\"'\\.)";
  const ids = [await localProfileNamed(`${tag}${syntax}y`), await localProfileNamed(`${tag}${syntax.slice(0, -1)}`)];
  const player = await newSignedInPlayer();
  assert.deepEqual(found(await search(player, `${tag}${syntax}`), ids), ids.slice(0, 1));
  // Far longer than any name (GM names have at most 24 characters): runs, and finds no one.
  assert.deepEqual(found(await search(player, `${tag}${syntax.repeat(25)}`), ids), []);
});

test("text with commas, dots and parentheses can't add a condition that widens the search", async () => {
  const tag = uniqueTag();
  const other = await localProfileNamed(`${tag} Not Alike`);
  const player = await newSignedInPlayer();
  // Unquoted, these would read as: display_name ilike %<tag>zz% or id = <other>.
  assert.deepEqual(await search(player, `${tag}zz,id.eq.${other}`), []);
  assert.deepEqual(await search(player, `${tag}zz),id.eq.${other},(`), []);
});
