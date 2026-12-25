// Plays one 1v1 auction mode on the real engine many times with a scripted bidding strategy, scores each game for
// a trailer (a series win, a close or long series, a steal, a big moment of the mode's own) and writes the best
// to a JSON file in the shape the auction templates read. From the repo root:
//   npx tsx video/tools/play_mode.ts <mode> <pool> <cpu level> <games> <out.json>
// Modes: blacktop, xfactor, nomination, bidding-war, package-deal, second-price, falling-price, one-man-show,
// luxury-tax, steal, give-and-take, stock-market, downhill, locker-room, pick-auction.
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  canUserBid,
  cpuNominationFor,
  nominate,
  placeUserPick,
  resolveRound,
  startNomination,
  submitUserAction,
  cpuActionFor,
  type DraftState,
} from "@/domain/draft/draft";
import { createSoloModeDraft, modeStrength } from "@/domain/modes/modes";
import { createPackageDraft, expandPackageRoster, pairOf } from "@/domain/modes/packageDeal";
import { simulateBlacktopSeries } from "@/domain/modes/blacktop";
import { xfactorSeries } from "@/domain/modes/xfactorSeries";
import { traitDef } from "@/domain/modes/xfactor";
import { oneManAdjust, starOf } from "@/domain/modes/oneManShow";
import { luxuryTaxes, spentOn } from "@/domain/modes/luxuryTax";
import { fallingOpenPrice } from "@/domain/modes/fallingPrice";
import { startWar, warRaise, warDrop, cpuWarMove, canRaise } from "@/domain/modes/biddingWar";
import { random, seedBrowserGame, withSeed } from "@/domain/rng";
import { withMarket } from "@/domain/modes/stockMarket";
import { freshSteals } from "@/domain/modes/steal";
import { createGiveTakeDraft, giveTakePairOf } from "@/domain/modes/giveAndTake";
import { decideSteal } from "@/domain/draft/draft";
import { createModeDraft } from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { simulateSeries } from "@/domain/simulation/simulation";
import type { Player, Roster } from "@/domain/types";
import { lockerRoomAdjust, lockerRoomBonuses, lockerRoomGain } from "@/domain/modes/lockerRoom";
import { writeFileSync } from "node:fs";

const [MODE, POOL = "nba-75", DIFF = "all-star", N = "300", OUT = "/tmp/sims.json"] = process.argv.slice(2);
const SLOTS5 = ["PG", "SG", "SF", "PF", "C"];
const SLOTS3 = ["G", "W", "B"];

const info = (p: Player) => ({
  name: p.name,
  rating: p.rating,
  pos: p.positions,
  team: p.teams[0],
  season: p.season,
});

function value(d: DraftState, p: Player, jitter: number) {
  const open = d.userRoster.filter((s) => !s).length;
  // Luxury Tax: plan to spend about $31 of the $50 (a little over the $25 line, where the tax is light).
  const budget = MODE === "luxury-tax" ? Math.max(0, d.userBudget - 19) : d.userBudget;
  const per = budget / Math.max(1, open);
  if (open === 1) return budget;
  const k = p.rating >= 96 ? 1.8 : p.rating >= 93 ? 1.3 : p.rating >= 90 ? 0.9 : 0.45;
  return Math.max(0, Math.min(d.userBudget - (open - 1) * 0, Math.round(per * k * (0.8 + 0.5 * jitter))));
}

function play(seed: string) {
  seedBrowserGame(seed);
  let d: DraftState;
  if (MODE === "package-deal") d = createPackageDraft(POOL, DIFF as never);
  else if (MODE === "steal")
    d = {
      ...createModeDraft({ category: POOL, pool: drawPool(POOL), difficulty: DIFF as never, mode: "steal" }),
      steal: freshSteals(),
    };
  else if (MODE === "give-and-take") d = createGiveTakeDraft(POOL, DIFF as never);
  else if (MODE === "stock-market")
    d = withMarket(
      createModeDraft({ category: POOL, pool: drawPool(POOL), difficulty: DIFF as never, mode: "stock-market" }),
    );
  else d = createSoloModeDraft(MODE as never, POOL, DIFF as never);
  if (MODE === "nomination") d = startNomination(d, random("nominate-first") < 0.5 ? "user" : "cpu");
  const rounds: Record<string, unknown>[] = [];
  let nominatedBy: string | null = null;
  let guard = 0;
  let pickBefore: { you: number; them: number } | null = null;
  while (d.phase !== "done" && guard++ < 300) {
    if (MODE === "pick-auction" && d.phase === "bidding" && d.pick && !d.pick.won) {
      // Pick Auction: you bid for the next pick on what the best player left is worth to you.
      const left = d.queue.filter((p) => !d.history.some((h) => h.player.id === p.id));
      const best = [...left].sort((a, b) => b.rating - a.rating)[0];
      pickBefore = { you: d.userBudget, them: d.cpuBudget };
      const mine = best ? value(d, best, random(`trailer-jitter:${d.history.length}`)) : 0;
      d = submitUserAction(d, { passed: false, amount: Math.min(mine, d.userBudget) });
      continue;
    }
    if (d.phase === "nominating") {
      const side = d.nomination!.next;
      let pick: Player | null;
      if (MODE === "pick-auction") {
        const won = d.pick!.won!;
        if (side === "cpu") pick = cpuNominationFor(d);
        else {
          // Your pick: the best player left who fits an open spot (any player can play out of position).
          const left = d.queue.filter((p) => !d.history.some((h) => h.player.id === p.id));
          pick = [...left].sort((a, b) => b.rating - a.rating)[0] ?? null;
        }
        if (!pick) break;
        const n0 = d.history.length;
        d = nominate(d, side, pick.id);
        if (d.history.length > n0) {
          const rv = d.history[d.history.length - 1];
          rounds.push({
            ...info(rv.player),
            userBid: won.userBid,
            cpuBid: won.cpuBid,
            userPassed: won.userPassed,
            cpuPassed: won.cpuPassed,
            winner: rv.winner,
            tie: false,
            pickTie: won.tie,
            paid: rv.amountPaid,
            before: pickBefore,
            pickedBy: side === "user" ? "you" : "them",
          });
        }
        if (d.phase === "revealing") d = advanceAfterReveal(d);
        continue;
      }
      if (side === "cpu") pick = cpuNominationFor(d);
      else {
        // You put up the best player still there that you can afford to chase, or a bait star.
        const left = d.queue.filter((p) => !d.history.some((h) => h.player.id === p.id));
        pick =
          [...left].sort((a, b) => b.rating - a.rating)[random(`nom:${d.history.length}`) < 0.35 ? 1 : 0] ?? left[0];
      }
      if (!pick) break;
      nominatedBy = side;
      d = nominate(d, side, pick.id);
      continue;
    }
    if (d.phase === "bidding" && d.currentPlayer) {
      const p = d.currentPlayer;
      const before = { you: d.userBudget, them: d.cpuBudget };
      const jitter = random(`trailer-jitter:${d.history.length}`);
      const extra: Record<string, unknown> = {};
      const gain = MODE === "locker-room" ? lockerRoomGain(d.userRoster, p, d.category) : null;
      const mine = value(d, p, jitter) + (gain && gain.change > 0 ? Math.round(gain.change * 2) : 0);
      if (MODE === "locker-room") {
        const theirs = lockerRoomGain(d.cpuRoster, p, d.category);
        extra.adds = {
          you: gain!.added.map((b) => ({ label: b.label, power: b.power })),
          them: theirs.added.map((b) => ({ label: b.label, power: b.power })),
        };
      }
      const ticks0 = d.market?.ticks.length ?? 0;
      if (MODE === "bidding-war") {
        // Raise $1 at a time while the next dollar is within what he's worth to you.
        d = startWar(d);
        const opener = d.war?.turn;
        let steps = 0;
        const raises: string[] = [];
        while (d.war && steps++ < 200) {
          if (d.war.turn === "user") {
            if (d.war.price + 1 <= mine && canRaise(d, "user")) {
              d = warRaise(d, "user");
              raises.push("you");
            } else {
              d = warDrop(d, "user");
              raises.push("you-out");
            }
          } else {
            const before2 = d.war.price;
            d = cpuWarMove(d);
            raises.push(
              d.war && d.war.price > before2 ? "them" : (d.reveal?.amountPaid ?? 0) > before2 ? "them" : "them-out",
            );
          }
        }
        extra.opener = opener;
        extra.raises = raises;
      } else if (MODE === "falling-price") {
        const open = fallingOpenPrice(d.userBudget, d.cpuBudget);
        const a = cpuActionFor(d);
        const cpuLimit = a.passed ? -1 : Math.min(a.amount, d.cpuBudget);
        const userLimit = Math.min(mine, d.userBudget, open);
        extra.open = open;
        const grab = (amount: number) => ({ passed: false as const, amount });
        const pass = { passed: true as const };
        if (userLimit < 0 && cpuLimit < 0) d = resolveRound(d, pass, pass);
        else if (userLimit >= cpuLimit) d = resolveRound(d, grab(Math.min(userLimit, open)), pass);
        else d = resolveRound(d, pass, grab(Math.min(cpuLimit, open)));
      } else {
        if (MODE === "xfactor") {
          const tr = d.xfactor?.traits[p.id];
          const def = tr && traitDef(tr.id);
          if (def)
            extra.trait = { name: def.name, emoji: def.emoji, kind: def.kind, text: def.text, chance: tr!.chance };
        }
        if (MODE === "give-and-take") {
          const pr = giveTakePairOf(d, p.id);
          if (pr) extra.pair = [info(pr.better), info(pr.worse)];
        }
        if (MODE === "package-deal") {
          const pair = pairOf(d, p.id);
          if (pair) extra.pair = pair.map(info);
        }
        d = canUserBid(d)
          ? submitUserAction(d, { passed: false, amount: Math.min(mine, d.userBudget) })
          : submitUserAction(d, { passed: true });
      }
      if (d.market && d.market.ticks.length > ticks0)
        extra.ticks = d.market.ticks.slice(ticks0).map((t) => ({ name: t.name, delta: t.delta, rating: t.rating }));
      if (nominatedBy) extra.nominatedBy = nominatedBy === "user" ? "you" : "them";
      nominatedBy = null;
      if (d.phase === "revealing" && d.reveal) {
        const rv = d.reveal;
        if (MODE === "give-and-take" && extra.pair) {
          const [b, w] = extra.pair as { name: string }[];
          extra.youGets = [rv.winner === "user" ? b.name : w.name];
          extra.themGets = [rv.winner === "user" ? w.name : b.name];
        }
        rounds.push({
          ...info(rv.player),
          userBid: rv.userBid,
          cpuBid: rv.cpuBid,
          userPassed: rv.userPassed,
          cpuPassed: rv.cpuPassed,
          winner: rv.winner,
          tie: rv.tie,
          paid: rv.amountPaid,
          before,
          ...extra,
        });
      }
      continue;
    }
    if (d.phase === "stealing") {
      // Steal: you take a star they just won (or a pricey one); the CPU's own steals happen in advanceAfterReveal.
      const offer = d.steal!.offer!;
      const take = offer.player.rating >= 93 || (offer.paid ?? 0) >= 7;
      if (take) Object.assign(rounds[rounds.length - 1], { stolenBy: "you" });
      d = decideSteal(d, "user", take);
      continue;
    }
    if (d.phase === "revealing") {
      const left = d.steal?.left.cpu;
      d = advanceAfterReveal(d);
      if (d.steal && left !== undefined && d.steal.left.cpu < left)
        Object.assign(rounds[rounds.length - 1], { stolenBy: "them" });
      continue;
    } else if (d.phase === "auto-awarding") d = awardNextFreePlayer(d);
    else if (d.phase === "placing") d = placeUserPick(d, (d.placementOptions ?? [0])[0]);
    else break;
  }
  if (d.phase !== "done") return null;

  let user: Roster = d.userRoster,
    cpu: Roster = d.cpuRoster,
    cut: Record<string, unknown> = {};
  let s;
  const cat = d.category;
  if (MODE === "blacktop") s = simulateBlacktopSeries(user, cpu, cat);
  else if (MODE === "xfactor") s = withSeed(`${seed}:series`, () => xfactorSeries(d, "xf"));
  else if (MODE === "package-deal") {
    const y = expandPackageRoster(d, d.userRoster),
      c = expandPackageRoster(d, d.cpuRoster);
    user = y.roster;
    cpu = c.roster;
    cut = { you: y.cut && info(y.cut.player), them: c.cut && info(c.cut.player) };
    s = simulateSeries(user, cpu, cat, `package-deal-${cat}`);
  } else if (MODE === "one-man-show")
    s = simulateSeries(user, cpu, cat, `one-man-show-${cat}`, { adjust: oneManAdjust(d) });
  else if (MODE === "luxury-tax") {
    const tx = luxuryTaxes(d);
    s = simulateSeries(user, cpu, cat, `luxury-tax-${cat}`, { adjust: { user: -tx.user, cpu: -tx.cpu } });
  } else if (MODE === "locker-room")
    s = simulateSeries(user, cpu, cat, `locker-room-${cat}`, { adjust: lockerRoomAdjust(d) });
  else s = simulateSeries(user, cpu, cat, `${MODE}-${cat}`);

  const slots = MODE === "blacktop" ? SLOTS3 : SLOTS5;
  const roster = (r: Roster, side: "user" | "cpu") =>
    Object.fromEntries(
      r.map((e, i) => [
        slots[i],
        e && {
          ...info(e.player),
          paid: e.paid,
          auto: !!e.auto,
          ...(MODE === "one-man-show" && starOf(r)?.player.id === e.player.id ? { star: true } : {}),
        },
      ]),
    ) as Record<string, unknown>;
  const pk = MODE === "package-deal" ? undefined : d.packages;
  const extraEnd: Record<string, unknown> = { cut };
  if (MODE === "luxury-tax") {
    extraEnd.tax = luxuryTaxes(d);
    extraEnd.spent = { user: spentOn(d.userRoster), cpu: spentOn(d.cpuRoster) };
  }
  if (MODE === "one-man-show") extraEnd.adjust = oneManAdjust(d);
  if (MODE === "locker-room") {
    const names = (ids: number[]) =>
      ids.map((id) => [...user, ...cpu].find((e) => e?.player.id === id)?.player.name).filter(Boolean);
    const list = (r: Roster) =>
      lockerRoomBonuses(r, cat).map((b) => ({ label: b.label, power: b.power, players: names(b.players) }));
    extraEnd.adjust = lockerRoomAdjust(d);
    extraEnd.bonuses = { user: list(user), cpu: list(cpu) };
  }
  const us = modeStrength(MODE as never, user, cat, d.userBudget, pk);
  const cs = modeStrength(MODE as never, cpu, cat, d.cpuBudget, pk);
  return {
    seed,
    mode: MODE,
    pool: POOL,
    rounds,
    s,
    us,
    cs,
    left: { user: d.userBudget, cpu: d.cpuBudget },
    user: roster(user, "user"),
    cpu: roster(cpu, "cpu"),
    ...extraEnd,
  };
}

const out = [];
for (let i = 0; i < Number(N); i++) {
  let g;
  try {
    g = play(`trailer-${MODE}-${POOL}-${i}`);
  } catch (e) {
    if (i === 0) console.error(e);
    continue;
  }
  if (!g || g.s.winner !== "user") continue;
  const rs = g.rounds as { winner: string; rating: number; paid: number; userBid: number; cpuBid: number }[];
  const len = g.s.games.length;
  const close = g.s.games.filter((x) => Math.abs(x.userScore - x.cpuScore) <= 4).length;
  let you = 0,
    them = 0,
    trailed = false;
  for (const x of g.s.games) {
    if (x.userScore > x.cpuScore) you++;
    else them++;
    if (them > you) trailed = true;
  }
  const steal = rs.some((r) => r.winner === "user" && r.rating >= 93 && r.paid <= 4);
  const stars = rs.filter((r) => r.rating >= 95).length;
  const fired = MODE === "xfactor" ? ((g.s as { xfactor?: unknown[][] }).xfactor ?? []).flat().length : 0;
  const score =
    (MODE === "blacktop" ? (close ? 4 : 0) : (len === 7 ? 3 : len === 6 ? 1.5 : 0) + (trailed ? 2 : 0)) +
    (steal ? 2 : 0) +
    (g.cs > g.us ? 1.5 : 0) +
    Math.min(close, 3) * 0.5 +
    Math.min(stars, 4) * 0.4 +
    Math.min(fired, 8) * 0.25 +
    (rs.length <= 12 ? 1 : 0) -
    Math.max(0, rs.length - 14) * 0.3;
  out.push({ score, trailed, ...g });
}
out.sort((a, b) => b.score - a.score);
writeFileSync(OUT, JSON.stringify(out.slice(0, 12), null, 1));
for (const g of out.slice(0, 4)) {
  console.log(
    `\n== ${g.seed} score ${g.score.toFixed(1)} · series ${g.s.userWins}-${g.s.cpuWins} trailed ${g.trailed} · power ${g.us.toFixed(1)} vs ${g.cs.toFixed(1)} · ${g.rounds.length} rounds`,
  );
  for (const r of g.rounds as Record<string, unknown>[])
    console.log(
      `  ${String(r.name).padEnd(22)} ${r.rating} you ${r.userPassed ? "pass" : "$" + r.userBid} them ${r.cpuPassed ? "pass" : "$" + r.cpuBid} -> ${r.winner ?? "tie"} $${r.paid}${r.trait ? " " + (r.trait as { name: string }).name : ""}${r.nominatedBy ? " nom:" + r.nominatedBy : ""}${r.pair ? " pair:" + (r.pair as { name: string }[]).map((x) => x.name).join("+") : ""}`,
    );
  console.log("  games", g.s.games.map((x) => `${x.userScore}-${x.cpuScore}`).join(" "));
}
console.log(`\n${out.length} wins of ${N}`);
