/**
 * One pass of the bots' activity (see src/domain/pvp/bots). Safe to run as often as
 * anyone likes: everything a bot does is planned for a set moment in its
 * online window, and a pass only does what's due and not done yet.
 *
 * Runs from /api/bots/tick, which visitors' browsers ping now and then, a
 * scheduled GitHub Action calls, and the daily cron also hits.
 */
import "server-only";
import { finishLastMonthIfNeeded, franchiseBots } from "./franchiseServer";
import { BOT_MODES, playAndSaveBotGame } from "./botGames";
import { botShop } from "./botWardrobe";
import { payRatingHour } from "./ratingPay";
import { rateOldGames } from "./cpuRating";
import { payDailyDraft, payWeeklyChallenge } from "./leaderboardPayouts";
import { botDue, botPlan, botRoll, botWindow, BOT_IDS, isBot, onlineBots } from "@/domain/pvp/bots";
import { closeExpiredGroups } from "./groupCron";
import { playBotRun } from "./groupGauntletServer";
import { botSubmitList, handleGroup, openOnlineLobbies, openOnlineLobby } from "./groupOps";
import type { GroupMode, GroupRow } from "./groupServer";
import {
  botJoinIfWaiting,
  botJoinMatch,
  botNudge,
  botOpenMatch,
  closeBotMatch,
  waitingPublicMatches,
} from "./matchServer";
import type { GameModeId } from "@/domain/modes/modes";
import { HOSTABLE_POLL_MODES, pollDay, pollFor, type PollMode } from "@/domain/progression/dailyPoll";
import type { SupabaseClient } from "@supabase/supabase-js";

/** The modes bots open games in, to get people playing them. (Not Mystery: they'd see the hidden players.) */
const PROMOTED_MODES: GameModeId[] = ["blacktop", "full-gm", "deficit", "nomination", "sunk-cost"];
const GROUP_MODES: GroupMode[] = ["gauntlet", "playoff-run"];

/** Share of the bots' solo CPU games that are Standard. */
const STANDARD_SHARE = 0.4;
/** How likely the two online bots are to play each other in a window. */
const RIVALRY_CHANCE = 0.5;

/** How long after its planned moment a bot's shopping errand can still run. */
const SHOP_SLOT_MS = 35 * 60 * 1000;
/** Errands this server has run (bot:window), so a busy window doesn't repeat one. */
const shopped = new Set<string>();

export async function runBotTick(db: SupabaseClient, now = Date.now()): Promise<string[]> {
  const log: string[] = [];
  const online = onlineBots(now);
  const onlineIds = new Set(online.map((b) => b.id));
  const win = botWindow(now);
  const step = async (label: string, fn: () => Promise<unknown>) => {
    try {
      const r = await fn();
      if (r !== false && r !== undefined && r !== null) log.push(label);
    } catch (e) {
      log.push(`${label}: ${(e as Error).message}`);
    }
  };
  log.push(`online: ${online.map((b) => b.name).join(" + ")}`);

  // 0. The top 5 in each mode's ratings get this hour's coins (once an hour).
  //    First, so a slow pass that runs out of time still pays.
  await step("rating pay", async () => {
    const paid = await payRatingHour(db, new Date(now));
    if (paid) log.push(paid);
    return null;
  });


  // 1. 1v1 games. A bot's own unjoined game closes when it goes offline;
  //    anyone else's that has waited long enough gets one of the online bots.
  const waiting = await waitingPublicMatches(db);
  for (const m of waiting) {
    if (isBot(m.host_id)) {
      if (!onlineIds.has(m.host_id)) await step(`closed ${m.id} (host offline)`, () => closeBotMatch(db, m.id));
    } else {
      await step(`bot joined ${m.id}`, () => botJoinIfWaiting(db, m, now));
    }
  }

  // 2. Now and then an online bot opens a game in one of the alternative modes.
  for (const bot of online) {
    if (!botDue(bot, "open", 0.6, 0.6, now)) continue;
    const { data: mine } = await db
      .from("matches")
      .select("id")
      .eq("host_id", bot.id)
      .gte("created_at", new Date(win.start).toISOString())
      .limit(1);
    if ((mine ?? []).length > 0) continue; // already opened one this window
    const mode = PROMOTED_MODES[Math.floor(botRoll(bot.id, "mode", win.index) * PROMOTED_MODES.length)];
    // Async only: live games still work, but there's rarely anyone on to play one.
    await step(`${bot.name} opened ${mode}`, () => botOpenMatch(db, bot, mode, "rounds"));
  }

  // 2a. Now and then the two online bots play each other (Standard about half
  //     the time), at most once a window. Rated like anyone's game; it moves
  //     along with each pass (src/server/matchServer seatReady).
  if (online.length === 2 && botDue(online[0], "rivalry", RIVALRY_CHANCE, 0.8, now)) {
    const [host, guest] = botRoll("rivalry", "host", win.index) < 0.5 ? online : [online[1], online[0]];
    const { data: met } = await db
      .from("matches")
      .select("id")
      .in("host_id", [host.id, guest.id])
      .in("guest_id", [host.id, guest.id])
      .gte("created_at", new Date(win.start).toISOString())
      .limit(1);
    if ((met ?? []).length === 0) {
      const mode: GameModeId =
        botRoll("rivalry", "standard", win.index) < 0.5
          ? "standard"
          : PROMOTED_MODES[Math.floor(botRoll("rivalry", "mode", win.index) * PROMOTED_MODES.length)];
      await step(`${host.name} vs ${guest.name} (${mode})`, async () => {
        const id = await botOpenMatch(db, host, mode, "rounds");
        if (!id) return null;
        return botJoinMatch(db, guest, id);
      });
    }
  }

  // 2b. Always an open game in one of today's poll modes, so anyone voting can
  //     go and play it. (Group-mode picks are covered by the lobbies below.)
  const pollHostable = pollFor(pollDay(new Date(now))).options.filter((m) => HOSTABLE_POLL_MODES.includes(m));
  if (pollHostable.length > 0 && online.length > 0) {
    const open = await waitingPublicMatches(db);
    const covered = open.some((m) =>
      pollHostable.includes(((m as { mode?: string | null }).mode ?? "standard") as PollMode),
    );
    if (!covered) {
      const bot = online[Math.floor(botRoll("poll", "host", win.index) * online.length)];
      const mode = pollHostable[Math.floor(botRoll(bot.id, "poll-mode", win.index) * pollHostable.length)];
      await step(`${bot.name} opened ${mode} for the poll`, () => botOpenMatch(db, bot, mode as GameModeId, "rounds"));
    }
  }

  // 3. Online lobbies: always one open per group mode, filling with online bots over the day.
  let lobbies = await openOnlineLobbies(db);
  for (const mode of GROUP_MODES) {
    if (!lobbies.some((l) => l.mode === mode)) await step(`opened ${mode} lobby`, () => openOnlineLobby(db, mode));
  }
  lobbies = await openOnlineLobbies(db);
  for (const lobby of lobbies) {
    for (const bot of online) {
      if (lobby.memberIds.includes(bot.id)) continue;
      const what = `lobby:${lobby.id}`;
      const at = botPlan(bot, what, 0.6, 0.9, now);
      // Only moments after the lobby opened: a bot can't have meant to join it before it existed.
      if (at === null || now < at || at < new Date(lobby.createdAt).getTime()) continue;
      await step(`${bot.name} joined ${lobby.mode} lobby`, () => handleGroup(db, bot.id, { op: "join", id: lobby.id }));
    }
  }

  // 4. Started Online groups: online bots play their Gauntlet runs and send their sealed lists.
  const { data: seats } = await db
    .from("group_members")
    .select("match_id, user_id, submitted")
    .in("user_id", Array.from(onlineIds));
  const ids = Array.from(new Set((seats ?? []).map((s) => s.match_id as string)));
  if (ids.length) {
    const { data: groups } = await db
      .from("group_matches")
      .select("id, mode, format, status, gauntlet")
      .in("id", ids)
      .eq("status", "active");
    for (const g of (groups ?? []) as Pick<GroupRow, "id" | "mode" | "format" | "status" | "gauntlet">[]) {
      for (const bot of online) {
        const seat = (seats ?? []).find((s) => s.match_id === g.id && s.user_id === bot.id);
        if (!seat) continue;
        if (g.mode === "gauntlet") {
          const entry = g.gauntlet?.players.find((p) => p.userId === bot.id);
          if (entry?.status === "playing" && botDue(bot, `run:${g.id}`, 1, 0.9, now)) {
            await step(`${bot.name} played a Gauntlet run`, () => playBotRun(db, g.id, bot));
          }
        } else if (g.format === "sealed" && !seat.submitted && botDue(bot, `list:${g.id}`, 1, 0.9, now)) {
          await step(`${bot.name} sent a sealed list`, () => botSubmitList(db, g.id, bot));
        }
      }
    }
  }

  // 5. 1v1 games with a bot in them: the bot makes its async moves once its
  //    thinking time is up, and calls time on a player whose clock ran out.
  const botList = BOT_IDS.join(",");
  const { data: going } = await db
    .from("matches")
    .select("id")
    .eq("status", "active")
    .or(`host_id.in.(${botList}),guest_id.in.(${botList})`)
    .order("last_move_at", { ascending: true })
    .limit(40);
  for (const m of going ?? []) await step(`nudged ${m.id}`, () => botNudge(db, m.id as string).then(() => undefined));

  // 6. Group games past their deadline.
  await step("closed expired groups", async () => {
    const closed = await closeExpiredGroups(db);
    if (closed.length) log.push(...closed);
    return closed.length ? true : false;
  });

  // 7. Franchise of the Month: the bots' front offices check the board (at most every 20 minutes).
  try {
    // A month's playoffs are played soon after midnight, not when someone first opens the page.
    await finishLastMonthIfNeeded(db, new Date(now));
    log.push(...(await franchiseBots(db, new Date(now))));
  } catch (e) {
    log.push(`franchise: ${(e as Error).message}`);
  }

  // 8. Online bots play Standard and the alternative modes against the CPU: up to three
  //    games a window each, at planned moments, every game saved and rated.
  for (const bot of online) {
    const due = [0, 1, 2].filter((n) => botDue(bot, `solo-${n}`, 0.75, 0.9, now)).length;
    if (due === 0) continue;
    const { count } = await db
      .from("games")
      .select("id", { count: "exact", head: true })
      .eq("user_id", bot.id)
      .in("mode", [...BOT_MODES, "cpu"])
      .gte("played_at", new Date(win.start).toISOString());
    const played = count ?? 0;
    if (played >= due) continue;
    // One game per pass, so a pass stays quick.
    // Standard, the main game, about two times in five; otherwise any alternative mode.
    const mode =
      botRoll(bot.id, "solo-standard", win.index, played) < STANDARD_SHARE
        ? "standard"
        : BOT_MODES[Math.floor(botRoll(bot.id, "solo-mode", win.index, played) * BOT_MODES.length)];
    await step("solo", async () => {
      log.push(await playAndSaveBotGame(db, bot, mode, `solo-${bot.id}-${win.index}-${played}`));
      return null;
    });
  }

  // 8b. Online bots go shopping now and then: buy and wear what they've earned
  //     (jerseys, name colors, rings, titles, pools). At most one errand a window.
  //     Only in the half hour after its planned moment (the tick runs at least
  //     that often), and once per server: an errand loads the bot's games.
  //     A bot still without a picture goes every window until it has one.
  const { data: looks } = await db
    .from("profiles")
    .select("id, avatar_url")
    .in(
      "id",
      online.map((b) => b.id),
    );
  const bare = new Set((looks ?? []).filter((p) => !p.avatar_url).map((p) => p.id as string));
  for (const bot of online) {
    const at = botPlan(bot, "shop", bare.has(bot.id) ? 1 : 0.6, 0.9, now);
    const key = `${bot.id}:${win.index}`;
    if (at === null || now < at || now > at + SHOP_SLOT_MS || shopped.has(key)) continue;
    if (shopped.size > 200) shopped.clear();
    shopped.add(key);
    await step(`${bot.name} shopping`, async () => {
      const did = await botShop(db, bot, win.index);
      if (did) log.push(did);
      return null;
    });
  }

  // 9. Older alternative-mode games that were saved before they were rated.
  await step("old games", async () => {
    log.push(...(await rateOldGames(db)));
    return null;
  });

  // 10. Leaderboards that have closed pay out: yesterday's Daily Draft, last
  //     week's Weekly Challenge (once each; src/server/leaderboardPayouts).
  await step("daily payout", async () => {
    log.push(...(await payDailyDraft(db, new Date(now))));
    return null;
  });
  await step("weekly payout", async () => {
    log.push(...(await payWeeklyChallenge(db, new Date(now))));
    return null;
  });

  return log;
}
