/**
 * One pass of the bots' activity (see src/domain/pvp/bots). Safe to run as often as
 * anyone likes: everything a bot does is planned for a set moment in its
 * online window, and a pass only does what's due and not done yet.
 *
 * Runs from GitHub Actions every 20 minutes (scripts/bots/tick.ts,
 * .github/workflows/bots.yml), off the site; /api/bots/tick runs it by hand.
 */
import "server-only";
import { finishLastMonthIfNeeded, franchiseBots } from "./franchiseServer";
import { BOT_MODES, botPlayModeWeek, playAndSaveBotGame, type BotMode } from "./botGames";
import { keepEarnedModes, keepPlayedModes, modeStatusFor } from "./modeUnlocks";
import { openModeFor } from "@/domain/progression/modeUnlocks";
import { botShop } from "./botWardrobe";
import { fetchUserGames } from "@/data/gameRecords";
import { payRatingHour } from "./ratingPay";
import { recordAchievements } from "./achievementsServer";
import { backpayBots } from "./botBackpay";
import { rateOldGames, rateOldGauntletRounds } from "./cpuRating";
import { payDailyDraft, payFeaturedGames, payFeaturedGm, payWeeklyChallenge } from "./leaderboardPayouts";
import { payModeWeek } from "./modeWeek";
import { botDue, botPlan, botRoll, botWindow, BOT_IDS, isBot, onlineBots } from "@/domain/pvp/bots";
import {
  BOT_DUEL_MODES,
  BOT_MAX_LIVE_DUELS,
  BOT_MAX_SOLO_PER_PASS,
  botForSlot,
  duelsDueBy,
  easternClock,
  modeForSlot,
  soloDueBy,
} from "@/domain/pvp/botSchedule";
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
import { botPlayPuzzle } from "./perfectPuzzles";
import { botPlayDailies } from "./botDailies";
import type { SupabaseClient } from "@supabase/supabase-js";

/** The modes bots open games in, to get people playing them. (Not Mystery: they'd see the hidden players.) */
const PROMOTED_MODES: GameModeId[] = BOT_DUEL_MODES.filter((m) => m !== "standard");
/** The group modes with Online lobbies (Playoff Run is played against CPUs only now). */
/** Every group mode keeps one Online lobby open. */
const GROUP_MODES: GroupMode[] = ["sealed-list", "read-the-room", "tag-team", "gauntlet"];

/** The one-time back pay gets this much of a pass; what's left continues next pass. */
const BACKPAY_BUDGET_MS = 25_000;
/** Achievements (replays, unlocks, coins) get this much of a pass; what's left continues next pass. */
const ACHIEVEMENTS_BUDGET_MS = 15_000;
/** A pass stops starting games after this long, to finish inside the route's minute. */
const PASS_BUDGET_MS = 40_000;

/**
 * Shopping errands a day across the AI GMs: about one per bot. Each errand
 * downloads the bot's whole game history (for its achievements), so they're
 * kept few to stay inside Supabase's 5 GB a month; an errand can buy up to
 * BOT_BUYS_PER_ERRAND things instead.
 */
const BOT_ERRANDS_PER_DAY = 14;
/** Scheduled passes a day (every 20 minutes), for the chance of an errand on each. */
const SCHEDULED_PASSES_PER_DAY = 72;
/** Purchases one errand can make, while the bot stays rich (BOT_RICH). */
const BOT_BUYS_PER_ERRAND = 3;
/** The chance an online bot plays a Perfect Team puzzle on a scheduled pass (every 20 minutes). */
const BOT_PUZZLE_CHANCE = 0.5;
/** A bot with this many coins after a purchase goes for a second one. */
const BOT_RICH = 2_500;
/** The window (minutes after midnight, Eastern) in which each online bot plays its Mode of the Week try. */
const BOT_MODE_WEEK_FROM = 9 * 60;
const BOT_MODE_WEEK_TO = 21 * 60;
/** The window (minutes past midnight Eastern) in which each bot plays its daily rounds. */
const BOT_DAILIES_FROM = 8 * 60;
const BOT_DAILIES_TO = 22 * 60;

export async function runBotTick(
  db: SupabaseClient,
  now = Date.now(),
  /** `schedule`: also play the day's scheduled games (the GitHub Actions pass sets it). */
  opts: { schedule?: boolean } = {},
): Promise<string[]> {
  const log: string[] = [];
  const began = Date.now();
  const clock = easternClock(now);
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

  // 0a. Achievements: replay what's new for each GM, save unlocks, pay their coins. GitHub Actions
  //     passes only: replays read whole histories, which is never Vercel's work.
  if (opts.schedule)
    await step("achievements", async () => {
      log.push(...(await recordAchievements(db, Date.now() + ACHIEVEMENTS_BUDGET_MS, now)));
      return null;
    });

  // 0b. Once: pay the AI GMs for what they did before they were paid like people.
  if (opts.schedule)
    await step("backpay", async () => {
      log.push(...(await backpayBots(db, began + BACKPAY_BUDGET_MS)));
      return null;
    });

  // 0c. Once each: everyone keeps the modes they'd played before modes had to be unlocked,
  //     and the ones they'd opened by play before modes cost coins too.
  if (opts.schedule)
    await step("keep played modes", async () => {
      log.push(...(await keepPlayedModes(db, began + BACKPAY_BUDGET_MS)));
      log.push(...(await keepEarnedModes(db, began + BACKPAY_BUDGET_MS)));
      return null;
    });

  // 1. 1v1 games. A bot's own unjoined game closes when it goes offline (but
  //    not the one kept open for today's poll: closing it would only open
  //    another, every time the online pair changes); anyone else's that has
  //    waited long enough gets one of the online bots.
  const pollModes = pollFor(pollDay(new Date(now))).options.filter((m) => HOSTABLE_POLL_MODES.includes(m));
  const waiting = await waitingPublicMatches(db);
  for (const m of waiting) {
    if (isBot(m.host_id)) {
      const forPoll = pollModes.includes(((m as { mode?: string | null }).mode ?? "standard") as PollMode);
      if (!onlineIds.has(m.host_id) && !forPoll)
        await step(`closed ${m.id} (host offline)`, () => closeBotMatch(db, m.id));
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

  // 2a. Bots play each other online, on the day's schedule (src/domain/pvp/botSchedule):
  //     a few going at once, each moving along with every pass (src/server/matchServer).
  if (opts.schedule)
    await step("duels", async () => {
      const { count: started } = await db
        .from("matches")
        .select("id", { count: "exact", head: true })
        .in("host_id", BOT_IDS)
        .in("guest_id", BOT_IDS)
        .neq("status", "cancelled")
        .gte("created_at", new Date(clock.midnight).toISOString());
      const { count: going } = await db
        .from("matches")
        .select("id", { count: "exact", head: true })
        .in("host_id", BOT_IDS)
        .in("guest_id", BOT_IDS)
        .eq("status", "active");
      let n = started ?? 0;
      let live = going ?? 0;
      while (n < duelsDueBy(clock.minutes) && live < BOT_MAX_LIVE_DUELS && Date.now() - began < PASS_BUDGET_MS) {
        const host = botForSlot(clock.day, `duel-${n}`, online);
        const guest = botForSlot(clock.day, `duel-${n}`, online, host);
        const open = openModeFor(await modeStatusFor(db, host.id), modeForSlot(clock.day, `duel-${n}`, BOT_DUEL_MODES));
        const mode = (BOT_DUEL_MODES as string[]).includes(open) ? (open as GameModeId) : "standard";
        const id = await botOpenMatch(db, host, mode, "rounds");
        if (!id || !(await botJoinMatch(db, guest, id))) {
          log.push(`duel ${host.name} v ${guest.name} (${mode}): couldn't start`);
          break;
        }
        log.push(`duel ${host.name} v ${guest.name} (${mode})`);
        n++;
        live++;
      }
      return null;
    });

  // 2c. Bots play the CPU in Standard and every alternative mode, on the day's
  //    schedule (src/domain/pvp/botSchedule): whatever is due by now, a few
  //    a pass, so a quiet spell is made up over the next passes.
  if (opts.schedule)
    await step("solo", async () => {
      const { count } = await db
        .from("games")
        .select("id", { count: "exact", head: true })
        .in("user_id", BOT_IDS)
        .in("mode", [...BOT_MODES, "cpu"])
        .gte("played_at", new Date(clock.midnight).toISOString());
      const played = count ?? 0;
      const due = Math.min(soloDueBy(clock.minutes) - played, BOT_MAX_SOLO_PER_PASS);
      for (let k = 0; k < due; k++) {
        if (Date.now() - began > PASS_BUDGET_MS) {
          log.push(`solo: out of time with ${due - k} due`);
          break;
        }
        const slot = played + k;
        const bot = botForSlot(clock.day, `solo-${slot}`, online);
        // A mode it hasn't opened yet: it plays the one before it, as a person would.
        const wanted = modeForSlot(clock.day, `solo-${slot}`, BOT_MODES);
        const open = openModeFor(await modeStatusFor(db, bot.id), wanted);
        const mode = (BOT_MODES as readonly string[]).includes(open) ? (open as BotMode) : "standard";
        log.push(await playAndSaveBotGame(db, bot, mode, `solo-${clock.day}-${slot}-${bot.id}`));
      }
      return null;
    });

  // 2b. Always an open game in one of today's poll modes, so anyone voting can
  //     go and play it. (Group-mode picks are covered by the lobbies below.)
  const pollHostable = pollModes;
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
    // Bots don't bid round by round as a team, so a Tag Team lobby waits for people.
    if (lobby.mode === "tag-team") continue;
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
  //    Oldest move first; whatever doesn't fit in the pass's time waits for the next.
  for (const m of going ?? []) {
    if (Date.now() - began > PASS_BUDGET_MS) {
      log.push("nudges: out of time");
      break;
    }
    await step(`nudged ${m.id}`, () => botNudge(db, m.id as string).then(() => undefined));
  }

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

  // 8b. Shopping: on each scheduled pass (every 20 minutes) one bot, often an
  //     online one, may run an errand: buy and wear what it has earned (jerseys,
  //     name colors, rings, titles, pools, modes). A bot with coins to spare buys
  //     more, up to BOT_BUYS_PER_ERRAND. About BOT_ERRANDS_PER_DAY a day across the bots.
  if (opts.schedule) {
    const slot = Math.floor(clock.minutes / 10);
    if (botRoll("errand", clock.day, slot) < BOT_ERRANDS_PER_DAY / SCHEDULED_PASSES_PER_DAY) {
      const bot = botForSlot(clock.day, `errand-${slot}`, online);
      await step(`${bot.name} shopping`, async () => {
        // Its history once for the whole errand (achievements don't change between purchases).
        const games = await fetchUserGames(db, bot.id);
        if (!games.ok) throw new Error(`games: ${games.error}`);
        for (let k = 0; k < BOT_BUYS_PER_ERRAND && Date.now() - began < PASS_BUDGET_MS; k++) {
          const did = await botShop(db, bot, slot * 2 + k + Number(clock.day.replace(/-/g, "")) * 1000, games.games);
          if (!did) break;
          log.push(did);
          if (!did.includes("bought")) break;
          const { data: p } = await db.from("profiles").select("coins").eq("id", bot.id).single();
          if (Number(p?.coins ?? 0) < BOT_RICH) break;
        }
        return null;
      });
    }
  }

  // 8c. Perfect Team puzzles: each online bot now and then plays a rated one at
  //     its level, so puzzle ratings settle before many people have played them.
  if (opts.schedule) {
    const slot = Math.floor(clock.minutes / 10);
    for (const bot of online) {
      if (Date.now() - began > PASS_BUDGET_MS) break;
      if (botRoll(bot.id, "puzzle", clock.day, slot) >= BOT_PUZZLE_CHANCE) continue;
      await step(`${bot.name} puzzle`, async () => {
        log.push(`${bot.name} ${await botPlayPuzzle(db, bot.id, bot.skill)}`);
        return null;
      });
    }
  }

  // 8d. Mode of the Week: each online bot plays the day's ranked try once, at
  //     its own time of day (between BOT_MODE_WEEK_FROM and BOT_MODE_WEEK_TO
  //     Eastern), so the week's board has company before the evening.
  if (opts.schedule) {
    for (const bot of online) {
      if (Date.now() - began > PASS_BUDGET_MS) break;
      const at =
        BOT_MODE_WEEK_FROM +
        Math.floor(botRoll(bot.id, "mode-week", clock.day) * (BOT_MODE_WEEK_TO - BOT_MODE_WEEK_FROM));
      if (clock.minutes < at) continue;
      await step(`${bot.name} mode of the week`, async () => {
        const did = await botPlayModeWeek(db, bot, new Date(now));
        if (did) log.push(did);
        return null;
      });
    }
  }

  // 8e. The daily rounds: each online bot plays today's Daily Draft, this
  //     week's Weekly Challenge once (not the daily puzzles: those boards are people only), at its own
  //     time of day (between BOT_DAILIES_FROM and BOT_DAILIES_TO Eastern), so
  //     the boards fill through the day rather than at the nightly backfill.
  if (opts.schedule) {
    for (const bot of online) {
      if (Date.now() - began > PASS_BUDGET_MS) break;
      const at =
        BOT_DAILIES_FROM + Math.floor(botRoll(bot.id, "dailies", clock.day) * (BOT_DAILIES_TO - BOT_DAILIES_FROM));
      if (clock.minutes < at) continue;
      await step(`${bot.name} dailies`, async () => {
        log.push(...(await botPlayDailies(db, bot, new Date(now))));
        return null;
      });
    }
  }

  // 9. Older alternative-mode games that were saved before they were rated.
  await step("old games", async () => {
    log.push(...(await rateOldGames(db)));
    log.push(...(await rateOldGauntletRounds(db)));
    return null;
  });

  // 10. Leaderboards that have closed pay out: yesterday's Daily Draft and
  //     Featured GM, last week's Featured Games, Weekly Challenge and Mode of the Week (once each;
  //     src/server/leaderboardPayouts, src/server/modeWeek).
  await step("daily payout", async () => {
    log.push(...(await payDailyDraft(db, new Date(now))));
    return null;
  });
  await step("featured gm payout", async () => {
    log.push(...(await payFeaturedGm(db, new Date(now))));
    return null;
  });
  await step("featured games payout", async () => {
    log.push(...(await payFeaturedGames(db, new Date(now))));
    return null;
  });
  await step("weekly payout", async () => {
    log.push(...(await payWeeklyChallenge(db, new Date(now))));
    return null;
  });
  await step("mode of the week payout", async () => {
    log.push(...(await payModeWeek(db, new Date(now))));
    return null;
  });

  return log;
}
