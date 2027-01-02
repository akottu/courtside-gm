/**
 * How each rated mode runs on the shared draft engine: everything it does differently from Standard, as one
 * ModeEngine per mode in MODE_ENGINES. The head-to-head setup, team strength and series (src/domain/modes/modes.ts
 * createMatchDraft, modeStrength, simulateMatchSeries) read these instead of asking which mode they have
 * (architecture-standards §8). A new rated mode is a GameModeId, its GAME_MODES entry and its entry here; the
 * `satisfies` below makes a missing one a type error.
 */
import { chemistryBoost } from "@/domain/draft/chemistry";
import { startNomination, type DraftState } from "@/domain/draft/draft";
import { drawPool, getPool } from "@/domain/players/pools";
import { random } from "@/domain/rng";
import { simulateSeries, teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import type { Player, Roster, Side } from "@/domain/types";
import { blacktopTeamStrength, simulateBlacktopSeries } from "./blacktop";
import { startCutDraft } from "./cutAndChoose";
import { deficitBudget } from "./deficit";
import { startTagging } from "./franchiseTag";
import { facilityFor, gmTeamStrength, simulateGmSeries } from "./fullGm";
import { createGiveTakeDraft } from "./giveAndTake";
import { lockerRoomAdjust, lockerRoomBonuses, ownBonus } from "./lockerRoom";
import { LUX_SOFT_CAP, luxuryTax, luxuryTaxes, spentOn } from "./luxuryTax";
import type { GameModeDef, GameModeId } from "./modes";
import { freshMulligans } from "./mulligan";
import { oneManAdjust, oneManStrength } from "./oneManShow";
import { createPackageDraft, expandPackageRoster } from "./packageDeal";
import { startPickAuction } from "./pickAuction";
import { snakeBoard, startSnakeDraft } from "./snakeDraft";
import { freshSteals } from "./steal";
import { withMarket } from "./stockMarket";
import { withXFactor } from "./xfactor";

/** What a roster's strength can depend on besides its players. */
export interface StrengthContext {
  category: string;
  /** Money the side has left (Full GM's facilities). */
  moneyLeft: number;
  /** Package Deal's pairs, to turn its stand-ins into the best five. */
  packages?: DraftState["packages"];
}

/**
 * Everything a rated mode does differently from Standard. Every part is optional: a mode without one plays that
 * part as Standard does.
 */
export interface ModeEngine {
  /** The draft, for a mode that doesn't start from the standard one (the pair modes). Nothing below applies. */
  createDraft?(category: string, def: GameModeDef): DraftState;
  /** The players dealt. Standard: `drawPool(category)`. */
  deal?(category: string, def: GameModeDef): Player[];
  /** Each side's starting money. Standard: the mode's budget each. */
  budgets?(def: GameModeDef): Record<Side, number>;
  /** What the mode sets on its fresh draft: its flags, who moves first, the market. Standard: nothing. */
  start?(draft: DraftState): DraftState;
  /** Whether an old match's X-Factor setting (before X-Factor was its own mode, Nov 2026) gives it traits. Default yes. */
  takesXFactorSetting?: boolean;
  /** A roster's team strength. Standard: `standardStrength`. */
  strength?(roster: Roster, ctx: StrengthContext): number;
  /**
   * What each side's power is moved by in the series (a tax, a star's lean). Standard: nothing. The series below
   * and the bots' own series (src/domain/pvp/botModes) both apply it.
   */
  seriesAdjust?(state: DraftState): Record<Side, number>;
  /** The series for a finished draft. Standard: a best-of-7 of the two rosters, with the mode's seriesAdjust. */
  series?(state: DraftState): SeriesResult;
  /** What the series is called. Standard: "7-Game Series". */
  seriesTitle?: string;
  /** One game, not a series (Blacktop's game to 21): a resigned game is saved 1-0, not 4-0. */
  singleGame?: boolean;
  /** What a saved game's results screen needs set on its rebuilt draft (One-Man Show's ×2 star, Snake Draft's picks). */
  resultsFlags?(): Partial<DraftState>;
  /** The players are hidden until won, so the server keeps them and the bots don't play it (Mystery). */
  hiddenPlayers?: boolean;
  /**
   * How a round of bidding goes head to head, when it isn't both GMs' bids at once: a falling price grabbed on the
   * server's clock (Falling Price), or raises in turn (Bidding War). Either is played live only.
   */
  bidding?: "falling" | "war";
}

/** Standard's team strength: the players plus their chemistry. */
export const standardStrength = (roster: Roster, category: string): number =>
  teamStrength(roster) + chemistryBoost(roster, category);

/** Standard's series: a best-of-7 between the two rosters as drafted. */
export const standardSeries = (state: DraftState, adjust?: Record<Side, number>): SeriesResult =>
  simulateSeries(state.userRoster, state.cpuRoster, state.category, "pvp", adjust ? { adjust } : undefined);

/** A coin flip for who goes first, on its own stream. */
const flip = (stream: string): Side => (random(stream) < 0.5 ? "user" : "cpu");

/** The whole pool shuffled and cut to the mode's size (Blacktop's and Full GM's deals). */
const shuffledPool = (category: string, def: GameModeDef): Player[] =>
  [...getPool(category)].sort(() => random("pvp-pool") - 0.5).slice(0, def.poolSize);

export const MODE_ENGINES = {
  standard: {},
  blacktop: {
    deal: shuffledPool,
    strength: (roster, ctx) => blacktopTeamStrength(roster, ctx.category),
    series: (state) => {
      const bt = simulateBlacktopSeries(state.userRoster, state.cpuRoster, state.category, "pvp-bt");
      // One game on a neutral court, in the shared series shape.
      return { ...bt, games: bt.games.map((g) => ({ ...g, userHomeCourt: false })) };
    },
    seriesTitle: "Game to 21",
    singleGame: true,
  },
  "full-gm": {
    deal: shuffledPool,
    strength: (roster, ctx) => gmTeamStrength(roster, ctx.category) + facilityFor(ctx.moneyLeft).bonus,
    series: (state) =>
      simulateGmSeries(state.userRoster, state.cpuRoster, "pvp-gm", state.category, {
        user: state.userBudget,
        cpu: state.cpuBudget,
      }),
  },
  // A coin flip picks the side that starts short.
  deficit: {
    budgets: (def) => {
      const short = deficitBudget();
      return random("deficit-side") < 0.5 ? { user: short, cpu: def.budget } : { user: def.budget, cpu: short };
    },
  },
  mystery: { hiddenPlayers: true },
  // A coin flip decides who puts the first player up.
  nomination: { start: (d) => startNomination(d, flip("nominate-first")) },
  "sunk-cost": { start: (d) => ({ ...d, allPay: true }) },
  // Its own mode since Nov 25 2026: every pool player gets a trait (so an old X-Factor setting adds nothing).
  xfactor: { start: withXFactor, takesXFactorSetting: false },
  "second-price": { start: (d) => ({ ...d, secondPrice: true }) },
  "open-book": {},
  // $50 each to the hard cap, but the money that counts is the $25 soft cap.
  "luxury-tax": {
    start: (d) => ({ ...d, luxuryTax: true, economyBudget: LUX_SOFT_CAP }),
    strength: (roster, ctx) => standardStrength(roster, ctx.category) - luxuryTax(spentOn(roster)),
    seriesAdjust: (state) => {
      const tax = luxuryTaxes(state);
      return { user: -tax.user, cpu: -tax.cpu };
    },
  },
  steal: { start: (d) => ({ ...d, steal: freshSteals() }) },
  "bidding-war": { bidding: "war" },
  // Pairs stand in for players (src/domain/modes/packageDeal); both GMs are people.
  "package-deal": {
    createDraft: (category, def) => ({
      ...createPackageDraft(category, "starter"),
      mode: def.id,
      economyBudget: def.budget,
      humans: ["user", "cpu"],
    }),
    // Each side's three pairs become its best five (its weakest fit cut), as against the CPU.
    strength: (roster, ctx) => {
      if (!ctx.packages) return standardStrength(roster, ctx.category);
      const five = expandPackageRoster({ packages: ctx.packages, category: ctx.category }, roster).roster;
      return standardStrength(five, ctx.category);
    },
    series: (state) =>
      simulateSeries(
        expandPackageRoster(state, state.userRoster).roster,
        expandPackageRoster(state, state.cpuRoster).roster,
        state.category,
        "pvp",
      ),
  },
  downhill: { start: (d) => ({ ...d, downhill: { user: null, cpu: null } }) },
  "falling-price": { bidding: "falling" },
  "one-man-show": {
    start: (d) => ({ ...d, oneManShow: true }),
    resultsFlags: () => ({ oneManShow: true }),
    strength: (roster, ctx) => oneManStrength(roster) + chemistryBoost(roster, ctx.category),
    seriesAdjust: oneManAdjust,
  },
  // Twelve on the board; a coin flip for who picks first.
  "snake-draft": {
    deal: (category) => snakeBoard(drawPool(category), getPool(category)),
    start: (d) => startSnakeDraft(d, flip("snake-first")),
    resultsFlags: () => ({ snake: { order: [] } }),
  },
  mulligan: { start: (d) => ({ ...d, mulligan: freshMulligans() }) },
  "cut-and-choose": {
    start: (d) => startCutDraft(d, flip("cut-first")),
    resultsFlags: () => ({ cut: { cutter: "user", teamA: [] } }),
  },
  // The market opens on the board as dealt (opening ratings, first arrows).
  "stock-market": { start: withMarket, takesXFactorSetting: false },
  // Both GMs tag a player before the bidding.
  "franchise-tag": { start: startTagging, takesXFactorSetting: false },
  // The edge (ties) starts with a coin flip.
  "pick-auction": { start: (d) => startPickAuction(d, flip("pick-edge")), takesXFactorSetting: false },
  // Pairs stand in for players here too (src/domain/modes/giveAndTake).
  "give-and-take": {
    createDraft: (category, def) => ({
      ...createGiveTakeDraft(category, "starter"),
      economyBudget: def.budget,
      humans: ["user", "cpu"],
    }),
  },
  // Its own bonuses (an opposing anchor comes off in the series: lockerRoomAdjust).
  "locker-room": {
    start: (d) => ({ ...d, lockerRoom: true }),
    strength: (roster, ctx) =>
      standardStrength(roster, ctx.category) + ownBonus(lockerRoomBonuses(roster, ctx.category)),
    seriesAdjust: lockerRoomAdjust,
  },
} satisfies Record<GameModeId, ModeEngine>;

/** A rated mode's engine (Standard's for an unknown id, as gameMode falls back to Standard). */
export const modeEngine = (id: string): ModeEngine =>
  (Object.hasOwn(MODE_ENGINES, id) ? MODE_ENGINES[id as GameModeId] : MODE_ENGINES.standard) as ModeEngine;
