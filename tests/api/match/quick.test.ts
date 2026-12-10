/**
 * Action: a player taps Play Online (POST /api/match, { op: "quick", format,
 * mode, shotClock }). They join the oldest open public game of that mode and
 * pace that someone else is hosting; if there's none (or they all fill first),
 * they open a public one of their own in a random pool. Runs against the local
 * Supabase stack: real sign-in, real database, the real route.
 *
 * Quick-match searches every open public game in the database, and other test
 * files run against the same one. So each test here works in its own mode and
 * pace that no other test file opens public games in, mostly live (a live game
 * leaves the lobby after 15 minutes), and every game a test leaves open is
 * cancelled when the file ends so no later run can join it.
 */
import { MODE_UNLOCK_GAMES } from "@/domain/progression/modeUnlocks";
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { LIVE_LOBBY_MS, MAX_WAITING_GAMES, type MatchRow } from "@/domain/pvp/pvp";
import { isValidPoolId } from "@/domain/players/pools";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  agoIso,
  bumpMatch,
  closeOpenMatchesOf,
  manyMatches,
  matchesHostedBy,
  matchRequest,
  opponentNamed,
  storedMatch,
  versionCheckedWrite,
  waitingMatch,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";
import { openModes } from "../../helpers/modes";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const hosts: string[] = [];
after(async () => {
  for (const id of hosts) await closeOpenMatchesOf(id);
});

/**
 * Starting state: no waiting public game of this mode and pace for anyone to join.
 * The AI GMs open public lobbies when the app's bot tick runs (a browser journey run
 * calls it), so a test that expects nothing to join clears its own mode and pace first.
 */
async function noOpenPublicGames(mode: string, format: string) {
  const { error } = await useLocalStack()
    .admin.from("matches")
    .update({ status: "cancelled" })
    .eq("status", "waiting")
    .eq("visibility", "public")
    .eq("mode", mode)
    .eq("format", format);
  if (error) throw new Error(`noOpenPublicGames: ${error.message}`);
}

const quick = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "quick", ...body }, player));

/**
 * A signed-in player whose open games are closed when the file ends, with
 * these modes open (bought), as a player needs to open a game in one.
 */
async function player(...modes: string[]) {
  const p = await newSignedInPlayer();
  hosts.push(p.id);
  if (modes.length) await openModes(p.id, ...modes);
  return p;
}

/** Starting state: an open public game hosted by someone else, created `ageMs` ago. */
async function openGame(over: Partial<MatchRow>, ageMs: number) {
  const host = await opponentNamed("Host");
  hosts.push(host);
  return waitingMatch(host, { visibility: "public", created_at: agoIso(ageMs), ...over });
}

const MINUTE = 60_000;

/** The parts of a quick-match game that say what kind of game it is. */
const kind = (m: MatchRow) => ({
  status: m.status,
  visibility: m.visibility,
  format: m.format,
  mode: m.mode ?? null,
  shot_clock: m.shot_clock ?? null,
  guest_id: m.guest_id,
});

// Every test owns its players, matches and (mode, pace), so they run at once.
describe('POST /api/match { op: "quick" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("with open games of the mode and pace, the player joins the oldest one", async () => {
    await noOpenPublicGames("sunk-cost", "live");
    const newer = await openGame({ format: "live", mode: "sunk-cost" }, 2 * MINUTE);
    const oldest = await openGame({ format: "live", mode: "sunk-cost" }, 5 * MINUTE);
    const me = await player("sunk-cost");
    const res = await quick({ format: "live", mode: "sunk-cost" }, me);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: oldest.id, joined: true });
    assert.deepEqual(
      [(await storedMatch(oldest.id)).guest_id, (await storedMatch(oldest.id)).status],
      [me.id, "active"],
    );
    assert.deepEqual((await storedMatch(newer.id)).status, "waiting", "the newer game is left for someone else");
    assert.deepEqual(await matchesHostedBy(me.id), [], "no game of their own is opened");
  });

  test("with no open game of the mode and pace, the player opens a public one in a random pool, with their shot clock", async () => {
    await noOpenPublicGames("nomination", "live");
    const me = await player("nomination");
    const res = await quick({ format: "live", mode: "nomination", shotClock: 12 }, me);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { id: string; code: string; joined: boolean };
    assert.equal(body.joined, false);
    const [mine] = await matchesHostedBy(me.id);
    assert.deepEqual([mine.id, mine.code], [body.id, body.code]);
    assert.deepEqual(kind(mine), {
      status: "waiting",
      visibility: "public",
      format: "live",
      mode: "nomination",
      shot_clock: 12,
      guest_id: null,
    });
    assert.ok(isValidPoolId(mine.category), `${mine.category} is a real pool`);
  });

  test("a player who hasn't opened the mode still joins the oldest open game of it", async () => {
    await noOpenPublicGames("second-price", "live");
    const game = await openGame({ format: "live", mode: "second-price" }, MINUTE);
    const me = await player();
    const res = await quick({ format: "live", mode: "second-price" }, me);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: game.id, joined: true });
    assert.equal((await storedMatch(game.id)).guest_id, me.id);
  });

  // ── Sad path: valid request, not allowed or nothing to join ─────────────────

  test("with no open game to join, a player who hasn't opened the mode is refused (403) and opens nothing", async () => {
    await noOpenPublicGames("downhill", "rounds");
    const me = await player("sunk-cost"); // another mode open doesn't open this one
    assert.deepEqual(await errorOf(await quick({ format: "rounds", mode: "downhill" }, me)), {
      status: 403,
      error: `Downhill is locked: play ${MODE_UNLOCK_GAMES} Falling Price games, then unlock it in the Shop.`,
    });
    assert.deepEqual(await matchesHostedBy(me.id), []);
  });

  test("a player's own open game isn't joined: they open another", async () => {
    await noOpenPublicGames("deficit", "live");
    const me = await player("deficit");
    const mine = await waitingMatch(me.id, {
      visibility: "public",
      format: "live",
      mode: "deficit",
      created_at: agoIso(MINUTE),
    });
    const body = (await (await quick({ format: "live", mode: "deficit" }, me)).json()) as {
      id: string;
      joined: boolean;
    };
    assert.equal(body.joined, false);
    assert.notEqual(body.id, mine.id);
    assert.equal((await storedMatch(mine.id)).guest_id, null);
    assert.equal((await matchesHostedBy(me.id)).length, 2);
  });

  test("a private open game of the mode and pace isn't joined: the player opens a public one", async () => {
    await noOpenPublicGames("nomination", "rounds");
    const hidden = await openGame({ format: "rounds", mode: "nomination", visibility: "private" }, MINUTE);
    const me = await player("nomination");
    const body = (await (await quick({ format: "rounds", mode: "nomination" }, me)).json()) as { joined: boolean };
    assert.equal(body.joined, false);
    assert.equal((await storedMatch(hidden.id)).guest_id, null);
    assert.deepEqual(
      (await matchesHostedBy(me.id)).map((m) => [m.mode, m.visibility]),
      [["nomination", "public"]],
    );
  });

  test("an open game of another mode isn't joined: the player opens one of their own mode", async () => {
    await noOpenPublicGames("blacktop", "rounds");
    const other = await openGame({ format: "rounds", mode: "standard" }, MINUTE);
    const me = await player("blacktop");
    const body = (await (await quick({ format: "rounds", mode: "blacktop" }, me)).json()) as { joined: boolean };
    assert.equal(body.joined, false);
    assert.equal((await storedMatch(other.id)).status, "waiting");
    assert.deepEqual(
      (await matchesHostedBy(me.id)).map((m) => [m.mode, m.format]),
      [["blacktop", "rounds"]],
    );
  });

  test("a live game that has sat in the lobby past 15 minutes isn't joined: the player opens their own", async () => {
    await noOpenPublicGames("full-gm", "live");
    const stale = await openGame({ format: "live", mode: "full-gm" }, LIVE_LOBBY_MS + MINUTE);
    const me = await player("full-gm");
    const body = (await (await quick({ format: "live", mode: "full-gm" }, me)).json()) as { joined: boolean };
    assert.equal(body.joined, false);
    assert.equal((await storedMatch(stale.id)).status, "waiting");
    assert.equal((await matchesHostedBy(me.id)).length, 1);
  });

  test("when someone else fills the open game first, the player opens their own instead", async () => {
    await noOpenPublicGames("xfactor", "live");
    const game = await openGame({ format: "live", mode: "xfactor" }, MINUTE);
    const rival = await opponentNamed("Rival");
    const me = await player("xfactor");
    const { result, raced } = await withRace(
      versionCheckedWrite(game.id),
      () => bumpMatch(game.id, { status: "active", guest_id: rival, guest_name: "Rival" }),
      () => quick({ format: "live", mode: "xfactor" }, me),
    );
    assert.equal(raced, 1);
    assert.equal(result.status, 200);
    const body = (await result.json()) as { id: string; joined: boolean };
    assert.equal(body.joined, false);
    assert.equal((await storedMatch(game.id)).guest_id, rival, "the rival keeps the seat");
    const [mine] = await matchesHostedBy(me.id);
    assert.deepEqual([mine.id, kind(mine).status, kind(mine).mode], [body.id, "waiting", "xfactor"]);
  });

  test(`a player hosting ${MAX_WAITING_GAMES} waiting games can't open another (400)`, async () => {
    const me = await player("deficit");
    await manyMatches(me.id, MAX_WAITING_GAMES, "waiting");
    await noOpenPublicGames("deficit", "rounds");
    assert.deepEqual(await errorOf(await quick({ format: "rounds", mode: "deficit" }, me)), {
      status: 400,
      error: `You have ${MAX_WAITING_GAMES} games waiting for players. Cancel one to open another.`,
    });
    assert.equal((await matchesHostedBy(me.id)).length, MAX_WAITING_GAMES, "no game was opened");
  });

  test("a signed-out visitor can't play online (401)", async () => {
    assert.equal((await errorOf(await quick({ format: "live", mode: "standard" }, null))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a shot clock that isn't one of the choices is dropped: the game gets the default", async () => {
    await noOpenPublicGames("mystery", "live");
    const me = await player("mystery");
    for (const shotClock of [99, "24", -12, null]) {
      assert.equal((await quick({ format: "live", mode: "mystery", shotClock }, me)).status, 200);
    }
    const mine = await matchesHostedBy(me.id);
    assert.deepEqual(
      mine.map((m) => [m.format, m.shot_clock ?? null]),
      [
        ["live", null],
        ["live", null],
        ["live", null],
        ["live", null],
      ],
    );
  });

  test("a pace that isn't live is played round by round", async () => {
    await noOpenPublicGames("sunk-cost", "rounds");
    const me = await player("sunk-cost");
    for (const format of ["sealed", "LIVE", 7]) {
      assert.equal((await quick({ format, mode: "sunk-cost" }, me)).status, 200);
    }
    assert.deepEqual(
      (await matchesHostedBy(me.id)).map((m) => [m.format, m.visibility]),
      [
        ["rounds", "public"],
        ["rounds", "public"],
        ["rounds", "public"],
      ],
    );
  });
});
