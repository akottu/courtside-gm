/**
 * Action: the host of an open public game asks whether a bot should take the
 * empty seat (POST /api/match, { op: "bot_check", id }). A live game nobody
 * has joined in a minute (an async one, in 20) gets one of the bots online
 * now as its guest. Runs against the local Supabase stack: real sign-in, real
 * database, the real route.
 *
 * The bots are real accounts with fixed ids (src/domain/pvp/bots.ts). The
 * local stack doesn't load db/seed/bots.sql, so ensureBotAccounts() creates
 * any that are missing, as the seed would; nothing here changes a bot's
 * profile, coins or ratings. Every waiting game a test leaves is cancelled
 * when it ends, so no quick-match can join it later.
 */
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { MatchRow } from "@/domain/pvp/pvp";
import { BOTS, onlineBots } from "@/domain/pvp/bots";
import { BOT_JOIN_ASYNC_MS, BOT_JOIN_LIVE_MS } from "@/server/matchServer";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  activeMatch,
  agoIso,
  closeOpenMatchesOf,
  ensureBotAccounts,
  matchRequest,
  noSuchMatch,
  notificationsOf,
  opponentNamed,
  storedMatch,
  waitingMatch,
  watchRequests,
} from "../../helpers/matchApi";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
  await ensureBotAccounts();
});

const hosts: string[] = [];
after(async () => {
  for (const id of hosts) await closeOpenMatchesOf(id);
});

const botCheck = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "bot_check", ...body }, player));

const seat = (m: MatchRow) => ({ status: m.status, guest_id: m.guest_id, version: m.version });
const SECOND = 1000;

/** Starting state: a signed-in host's open game, created `ageMs` ago (public unless `over` says otherwise). */
async function openGame(ageMs: number, over: Partial<MatchRow> = {}) {
  const host = await newSignedInPlayer();
  hosts.push(host.id);
  const match = await waitingMatch(host.id, { visibility: "public", created_at: agoIso(ageMs), ...over });
  return { host, match };
}

/** The bots online now (or a moment ago, if a test straddles the change of pair). */
const botsOnlineAround = (before: number) => new Set([...onlineBots(before), ...onlineBots()].map((b) => b.id));

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "bot_check" }', { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a live public game that has waited a minute gets an online bot as its guest, ready, and the host is told", async () => {
    const { host, match } = await openGame(BOT_JOIN_LIVE_MS + 5 * SECOND, { format: "live" });
    const asked = Date.now();
    const res = await botCheck({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { joined: true });
    const after = await storedMatch(match.id);
    assert.equal(after.status, "active");
    assert.ok(botsOnlineAround(asked).has(after.guest_id!), `${after.guest_id} is one of the bots online now`);
    const bot = BOTS.find((b) => b.id === after.guest_id)!;
    assert.deepEqual(
      [after.guest_name, after.guest_cpu, after.guest_ready, after.state?.phase],
      [bot.name, true, true, "bidding"],
    );
    assert.deepEqual(await notificationsOf(host.id), [
      { type: "match_invite", title: `${bot.name} joined your match`, link: `/match/${match.id}` },
    ]);
  });

  test("an async public game gets a bot once it has waited 20 minutes", async () => {
    const { host, match } = await openGame(BOT_JOIN_ASYNC_MS + 5 * SECOND, { format: "rounds" });
    const asked = Date.now();
    assert.deepEqual(await (await botCheck({ id: match.id }, host)).json(), { joined: true });
    const after = await storedMatch(match.id);
    assert.equal(after.status, "active");
    assert.ok(botsOnlineAround(asked).has(after.guest_id!));
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a live game a few seconds short of a minute gets no bot: it stays open", async () => {
    const { host, match } = await openGame(BOT_JOIN_LIVE_MS - 10 * SECOND, { format: "live" });
    assert.deepEqual(await (await botCheck({ id: match.id }, host)).json(), { joined: false });
    assert.deepEqual(seat(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  test("an async game that has waited a live game's minute, but not 20, gets no bot", async () => {
    const { host, match } = await openGame(BOT_JOIN_ASYNC_MS - 60 * SECOND, { format: "rounds" });
    assert.deepEqual(await (await botCheck({ id: match.id }, host)).json(), { joined: false });
    assert.deepEqual(seat(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  test("a private game never gets a bot, however long it has waited", async () => {
    const { host, match } = await openGame(BOT_JOIN_ASYNC_MS * 2, { format: "live", visibility: "private" });
    assert.deepEqual(await (await botCheck({ id: match.id }, host)).json(), { joined: false });
    assert.equal((await storedMatch(match.id)).status, "waiting");
  });

  test("a Mystery game gets no bot (it would see the hidden players)", async () => {
    const { host, match } = await openGame(BOT_JOIN_ASYNC_MS * 2, { format: "live", mode: "mystery" });
    assert.deepEqual(await (await botCheck({ id: match.id }, host)).json(), { joined: false });
    assert.equal((await storedMatch(match.id)).status, "waiting");
  });

  test("only the host can call a bot in: anyone else asking changes nothing", async () => {
    const { match } = await openGame(BOT_JOIN_ASYNC_MS * 2, { format: "live" });
    const stranger = await newSignedInPlayer();
    assert.deepEqual(await (await botCheck({ id: match.id }, stranger)).json(), { joined: false });
    assert.deepEqual(seat(await storedMatch(match.id)), { status: "waiting", guest_id: null, version: 0 });
  });

  test("a game someone has already joined keeps its guest, however long ago it opened", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest, {
      format: "live",
      visibility: "public",
      created_at: agoIso(BOT_JOIN_ASYNC_MS * 2),
    });
    assert.deepEqual(await (await botCheck({ id: match.id }, host)).json(), { joined: false });
    assert.deepEqual(seat(await storedMatch(match.id)), { status: "active", guest_id: guest, version: 1 });
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await botCheck({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't call a bot in (401): the game stays open", async () => {
    const { match } = await openGame(BOT_JOIN_ASYNC_MS * 2, { format: "live" });
    assert.equal((await errorOf(await botCheck({ id: match.id }, null))).status, 401);
    assert.equal((await storedMatch(match.id)).status, "waiting");
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400) and the game stays open", async () => {
    const { host, match } = await openGame(BOT_JOIN_ASYNC_MS * 2, { format: "live" });
    for (const body of [{}, { id: 7 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await botCheck(body, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.equal((await storedMatch(match.id)).status, "waiting");
  });
});
